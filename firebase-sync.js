import {
  initializeApp,
  getApps
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  writeBatch
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";

export function isFirebaseConfigValid(config) {
  return Boolean(
    config &&
      typeof config.apiKey === "string" &&
      config.apiKey.trim().length > 0 &&
      typeof config.projectId === "string" &&
      config.projectId.trim().length > 0
  );
}

/**
 * Parses either strict JSON or a JS object snippet copied from the Firebase Console.
 */
export function parseFirebaseConfigSnippet(raw) {
  const text = String(raw || "").trim();
  if (!text) return null;

  // Extract object literal if user pasted `const firebaseConfig = { ... };`
  const firstBrace = text.indexOf("{");
  const lastBrace = text.lastIndexOf("}");
  const slice = firstBrace !== -1 && lastBrace > firstBrace ? text.slice(firstBrace, lastBrace + 1) : text;

  try {
    return JSON.parse(slice);
  } catch (_) {
    // Convert unquoted JS object keys and single quotes to JSON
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
    this.collectionName = "pantry_items";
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

  connect(config, collectionName, callbacks = {}) {
    this.disconnect();

    if (!isFirebaseConfigValid(config)) {
      throw new Error("Missing required Firebase apiKey or projectId.");
    }

    const cleanCollection = (collectionName || "pantry_items").trim() || "pantry_items";
    this.collectionName = cleanCollection;

    const appName = `pantry_${config.projectId}_${config.apiKey.slice(-6)}`;
    const existing = getApps().find((a) => a.name === appName);
    const app = existing || initializeApp(config, appName);

    this.db = getFirestore(app);

    let isFirstSnapshot = true;
    const colRef = collection(this.db, this.collectionName);

    this.unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const items = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() || {};
          items.push({
            id: docSnap.id,
            name: String(data.name || ""),
            location: data.location === "Storage Room" ? "Storage Room" : "Kitchen",
            category: String(data.category || ""),
            quantity: Number.isFinite(Number(data.quantity)) ? Number(data.quantity) : 0,
            unit: String(data.unit || "pcs"),
            expiryDate: String(data.expiryDate || ""),
            notes: String(data.notes || ""),
            createdAt: Number(data.createdAt) || Date.now()
          });
        });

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

  toFirestoreDoc(item) {
    return {
      name: String(item.name || "").trim(),
      location: item.location === "Storage Room" ? "Storage Room" : "Kitchen",
      category: String(item.category || "").trim(),
      quantity: Math.max(0, Number(item.quantity) || 0),
      unit: String(item.unit || "pcs").trim() || "pcs",
      expiryDate: String(item.expiryDate || ""),
      notes: String(item.notes || "").trim(),
      createdAt: Number(item.createdAt) || Date.now(),
      updatedAt: Date.now()
    };
  }

  async upsertItem(item) {
    if (!this.db) return;
    const ref = doc(this.db, this.collectionName, item.id);
    await setDoc(ref, this.toFirestoreDoc(item));
  }

  async deleteItem(id) {
    if (!this.db) return;
    const ref = doc(this.db, this.collectionName, id);
    await deleteDoc(ref);
  }

  async pushAll(items) {
    if (!this.db) {
      throw new Error("Firebase is not connected.");
    }
    const list = Array.isArray(items) ? items : [];
    const CHUNK_SIZE = 400;
    for (let i = 0; i < list.length; i += CHUNK_SIZE) {
      const batch = writeBatch(this.db);
      const chunk = list.slice(i, i + CHUNK_SIZE);
      for (const item of chunk) {
        const ref = doc(this.db, this.collectionName, item.id);
        batch.set(ref, this.toFirestoreDoc(item));
      }
      await batch.commit();
    }
    return list.length;
  }

  async replaceAll(newItems, previousIds = []) {
    if (!this.db) return;
    const nextIds = new Set(newItems.map((i) => i.id));
    const toDelete = previousIds.filter((id) => !nextIds.has(id));

    const ops = [];
    for (const id of toDelete) {
      ops.push({ type: "delete", id });
    }
    for (const item of newItems) {
      ops.push({ type: "set", item });
    }

    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(this.db);
      for (const op of ops.slice(i, i + CHUNK_SIZE)) {
        if (op.type === "delete") {
          batch.delete(doc(this.db, this.collectionName, op.id));
        } else {
          batch.set(doc(this.db, this.collectionName, op.item.id), this.toFirestoreDoc(op.item));
        }
      }
      await batch.commit();
    }
  }
}
