import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  update,
  remove,
  onValue
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js";

export function isFirebaseConfigValid(config) {
  return Boolean(
    config &&
      typeof config.databaseURL === "string" &&
      /^https:\/\/.+/.test(config.databaseURL.trim())
  );
}

export function sanitizeDbKey(id) {
  return String(id || "").replace(/[.#$\[\]/]/g, "_");
}

/**
 * Parses either strict JSON or a JS object snippet copied from the Firebase Console.
 */
export function parseFirebaseConfigSnippet(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  const slice =
    firstBrace !== -1 && lastBrace > firstBrace
      ? text.slice(firstBrace, lastBrace + 1)
      : text;

  try {
    return JSON.parse(slice);
  } catch (_) {
    const normalized = slice
      .replace(/\/\/.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, '"$1"')
      .replace(/([{,]\s*)([a-zA-Z0-9_]+)\s*:/g, '$1"$2":')
      .replace(/,\s*}/g, "}");
    return JSON.parse(normalized);
  }
}

export class FirebaseSyncClient {
  constructor() {
    this.db = null;
    this.dbPath = "pantry_items";
    this.unsubscribe = null;
    this.connected = false;
  }

  disconnect() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.db = null;
    this.connected = false;
  }

  connect(config, dbPath, callbacks = {}) {
    this.disconnect();

    if (!isFirebaseConfigValid(config)) {
      throw new Error("Missing a valid Firebase Realtime Database URL (https://...).");
    }

    const cleanPath = (dbPath || "pantry_items").trim().replace(/^\/+|\/+$/g, "") || "pantry_items";
    this.dbPath = cleanPath;

    const cleanConfig = { ...config };
    // Filter out empty optional strings so Firebase SDK initializes cleanly
    for (const key of Object.keys(cleanConfig)) {
      if (typeof cleanConfig[key] === "string" && cleanConfig[key].trim() === "") {
        delete cleanConfig[key];
      }
    }

    const appTag = `${cleanConfig.projectId || "rtdb"}_${cleanConfig.databaseURL}`
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 48);
    const existing = getApps().find((a) => a.name === appTag);
    const app = existing || initializeApp(cleanConfig, appTag);

    this.db = getDatabase(app, cleanConfig.databaseURL);

    let isFirstSnapshot = true;
    const listRef = ref(this.db, this.dbPath);

    this.unsubscribe = onValue(
      listRef,
      (snapshot) => {
        const val = snapshot.val();
        const items = [];

        if (val && typeof val === "object") {
          for (const [key, data] of Object.entries(val)) {
            if (!data || typeof data !== "object") continue;
            items.push({
              id: sanitizeDbKey(data.id || key),
              name: String(data.name || ""),
              location: data.location === "Storage Room" ? "Storage Room" : "Kitchen",
              category: String(data.category || ""),
              quantity: Number.isFinite(Number(data.quantity)) ? Number(data.quantity) : 0,
              unit: String(data.unit || "pcs"),
              expiryDate: String(data.expiryDate || ""),
              notes: String(data.notes || ""),
              imageData: typeof data.imageData === "string" ? data.imageData : "",
              createdAt: Number(data.createdAt) || Date.now()
            });
          }
        }

        this.connected = true;
        if (callbacks.onItems) {
          callbacks.onItems(items, { isFirstSnapshot });
        }
        isFirstSnapshot = false;
      },
      (error) => {
        this.connected = false;
        if (callbacks.onError) {
          callbacks.onError(error);
        }
      }
    );
  }

  toRtdbRecord(item) {
    const id = sanitizeDbKey(item.id);
    return {
      id,
      name: String(item.name || "").trim(),
      location: item.location === "Storage Room" ? "Storage Room" : "Kitchen",
      category: String(item.category || "").trim(),
      quantity: Math.max(0, Number(item.quantity) || 0),
      unit: String(item.unit || "pcs").trim() || "pcs",
      expiryDate: String(item.expiryDate || ""),
      notes: String(item.notes || "").trim(),
      imageData: typeof item.imageData === "string" ? item.imageData : "",
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Date.now()
    };
  }

  async upsertItem(item) {
    if (!this.db) return;
    const key = sanitizeDbKey(item.id);
    const itemRef = ref(this.db, `${this.dbPath}/${key}`);
    await set(itemRef, this.toRtdbRecord(item));
  }

  async deleteItem(id) {
    if (!this.db) return;
    const key = sanitizeDbKey(id);
    const itemRef = ref(this.db, `${this.dbPath}/${key}`);
    await remove(itemRef);
  }

  async pushAll(items) {
    if (!this.db) {
      throw new Error("Firebase Realtime Database is not connected.");
    }
    const list = Array.isArray(items) ? items : [];
    const updates = {};
    for (const item of list) {
      const key = sanitizeDbKey(item.id);
      updates[key] = this.toRtdbRecord(item);
    }
    if (Object.keys(updates).length > 0) {
      await update(ref(this.db, this.dbPath), updates);
    }
    return list.length;
  }

  async replaceAll(newItems) {
    if (!this.db) return;
    const payload = {};
    for (const item of newItems) {
      const key = sanitizeDbKey(item.id);
      payload[key] = this.toRtdbRecord(item);
    }
    await set(ref(this.db, this.dbPath), Object.keys(payload).length > 0 ? payload : null);
  }
}
