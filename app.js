import { DEFAULT_FIREBASE_CONFIG, DEFAULT_DB_PATH } from "./firebase-config.js";
import {
  FirebaseSyncClient,
  isFirebaseConfigValid,
  parseFirebaseConfigSnippet
} from "./firebase-sync.js";

const STORAGE_KEY = "pantry_tracker_items_v1";
const SETTINGS_KEY = "pantry_tracker_settings_v1";
const FIREBASE_STORAGE_KEY = "pantry_firebase_config_v1";
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const firebaseSync = new FirebaseSyncClient();

const state = {
  items: [],
  alertDays: 7,
  search: "",
  location: "all",
  category: "all",
  status: "all",
  sort: "expiry-asc",
  alertDismissedKey: "",
  lastNotifiedKey: "",
  draftImageData: "",
  firebaseConfig: null,
  firebaseCollection: DEFAULT_DB_PATH,
  syncStatus: "local", // "local" | "connecting" | "connected" | "error"
  syncError: ""
};

  const els = {
    alertBanner: document.getElementById("alertBanner"),
    alertTitle: document.getElementById("alertTitle"),
    alertMessage: document.getElementById("alertMessage"),
    viewUrgentBtn: document.getElementById("viewUrgentBtn"),
    dismissAlertBtn: document.getElementById("dismissAlertBtn"),

    statTotal: document.getElementById("statTotal"),
    statLocations: document.getElementById("statLocations"),
    statExpired: document.getElementById("statExpired"),
    statSoon: document.getElementById("statSoon"),
    statSoonMeta: document.getElementById("statSoonMeta"),
    statFresh: document.getElementById("statFresh"),
    statCards: document.querySelectorAll(".stat-card"),

    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    locationBtns: document.querySelectorAll(".seg-btn"),
    categoryFilter: document.getElementById("categoryFilter"),
    statusFilter: document.getElementById("statusFilter"),
    sortSelect: document.getElementById("sortSelect"),
    alertDaysInput: document.getElementById("alertDaysInput"),

    itemsContainer: document.getElementById("itemsContainer"),
    resultCount: document.getElementById("resultCount"),
    listHeading: document.getElementById("listHeading"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyDesc: document.getElementById("emptyDesc"),
    emptyAddBtn: document.getElementById("emptyAddBtn"),
    emptyResetFiltersBtn: document.getElementById("emptyResetFiltersBtn"),

    addItemBtn: document.getElementById("addItemBtn"),
    notifyBtn: document.getElementById("notifyBtn"),
    notifyBtnText: document.getElementById("notifyBtnText"),
    exportBtn: document.getElementById("exportBtn"),
    importInput: document.getElementById("importInput"),
    resetDemoBtn: document.getElementById("resetDemoBtn"),
    clearAllBtn: document.getElementById("clearAllBtn"),

    itemModal: document.getElementById("itemModal"),
    modalTitle: document.getElementById("modalTitle"),
    itemForm: document.getElementById("itemForm"),
    itemId: document.getElementById("itemId"),
    itemName: document.getElementById("itemName"),
    itemLocation: document.getElementById("itemLocation"),
    itemCategory: document.getElementById("itemCategory"),
    itemQty: document.getElementById("itemQty"),
    itemUnit: document.getElementById("itemUnit"),
    itemExpiry: document.getElementById("itemExpiry"),
    itemNotes: document.getElementById("itemNotes"),
    itemImageInput: document.getElementById("itemImageInput"),
    removeImageBtn: document.getElementById("removeImageBtn"),
    itemImageMeta: document.getElementById("itemImageMeta"),
    itemImagePreviewWrap: document.getElementById("itemImagePreviewWrap"),
    itemImagePreview: document.getElementById("itemImagePreview"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    cancelModalBtn: document.getElementById("cancelModalBtn"),

    photoModal: document.getElementById("photoModal"),
    photoModalTitle: document.getElementById("photoModalTitle"),
    photoModalImg: document.getElementById("photoModalImg"),
    closePhotoModalBtn: document.getElementById("closePhotoModalBtn"),

    cloudSyncBtn: document.getElementById("cloudSyncBtn"),
    cloudSyncText: document.getElementById("cloudSyncText"),
    firebaseModal: document.getElementById("firebaseModal"),
    firebaseForm: document.getElementById("firebaseForm"),
    closeFirebaseModalBtn: document.getElementById("closeFirebaseModalBtn"),
    firebaseStatusBox: document.getElementById("firebaseStatusBox"),
    fbPasteInput: document.getElementById("fbPasteInput"),
    fbDatabaseURL: document.getElementById("fbDatabaseURL"),
    fbApiKey: document.getElementById("fbApiKey"),
    fbProjectId: document.getElementById("fbProjectId"),
    fbAppId: document.getElementById("fbAppId"),
    fbCollection: document.getElementById("fbCollection"),
    fbDisconnectBtn: document.getElementById("fbDisconnectBtn"),
    fbPushLocalBtn: document.getElementById("fbPushLocalBtn"),

    toast: document.getElementById("toast")
  };

  let toastTimer = null;

  function todayMidnight() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  function formatDateISO(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function addDaysISO(days) {
    const d = todayMidnight();
    d.setDate(d.getDate() + days);
    return formatDateISO(d);
  }

  function parseLocalDate(isoStr) {
    const parts = String(isoStr || "").split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }

  function getDaysUntilExpiry(isoStr) {
    const target = parseLocalDate(isoStr);
    if (!target) return 9999;
    return Math.round((target.getTime() - todayMidnight().getTime()) / MS_PER_DAY);
  }

  function getExpiryStatus(daysLeft) {
    if (daysLeft < 0) return "expired";
    if (daysLeft <= state.alertDays) return "soon";
    return "fresh";
  }

  function formatRelativeExpiry(daysLeft) {
    if (daysLeft < -1) return `Expired ${Math.abs(daysLeft)} days ago`;
    if (daysLeft === -1) return "Expired yesterday";
    if (daysLeft === 0) return "Expires today!";
    if (daysLeft === 1) return "Expires tomorrow";
    return `${daysLeft} days left`;
  }

  function formatDisplayDate(isoStr) {
    const d = parseLocalDate(isoStr);
    if (!d) return isoStr;
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return `item_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function buildSampleItems() {
    const now = Date.now();
    return [
      {
        id: createId(),
        name: "Whole Milk",
        location: "Kitchen",
        category: "Dairy & Eggs",
        quantity: 2,
        unit: "L",
        expiryDate: addDaysISO(-1),
        notes: "Fridge door top shelf",
        createdAt: now - 500000
      },
      {
        id: createId(),
        name: "Greek Yogurt",
        location: "Kitchen",
        category: "Dairy & Eggs",
        quantity: 3,
        unit: "packs",
        expiryDate: addDaysISO(2),
        notes: "Middle fridge rack",
        createdAt: now - 400000
      },
      {
        id: createId(),
        name: "Fresh Spinach",
        location: "Kitchen",
        category: "Vegetables & Fruits",
        quantity: 1,
        unit: "packs",
        expiryDate: addDaysISO(4),
        notes: "Crisper drawer",
        createdAt: now - 300000
      },
      {
        id: createId(),
        name: "Canned Chickpeas",
        location: "Storage Room",
        category: "Canned & Jarred",
        quantity: 6,
        unit: "cans",
        expiryDate: addDaysISO(6),
        notes: "Rack A2 - check older tins first",
        createdAt: now - 200000
      },
      {
        id: createId(),
        name: "Basmati Rice",
        location: "Storage Room",
        category: "Grains & Pasta",
        quantity: 5,
        unit: "kg",
        expiryDate: addDaysISO(180),
        notes: "Airtight bin, bottom shelf",
        createdAt: now - 100000
      },
      {
        id: createId(),
        name: "Extra Virgin Olive Oil",
        location: "Kitchen",
        category: "Spices & Condiments",
        quantity: 1,
        unit: "bottles",
        expiryDate: addDaysISO(95),
        notes: "Spice cabinet next to stove",
        createdAt: now - 50000
      },
      {
        id: createId(),
        name: "Tomato Pasta Sauce",
        location: "Storage Room",
        category: "Canned & Jarred",
        quantity: 4,
        unit: "jars",
        expiryDate: addDaysISO(45),
        notes: "Shelf B1",
        createdAt: now - 25000
      }
    ];
  }

  function loadState() {
    try {
      const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      if (Number.isFinite(savedSettings.alertDays) && savedSettings.alertDays >= 1) {
        state.alertDays = Math.min(90, Math.round(savedSettings.alertDays));
      }
    } catch (_) {
      // Ignore malformed settings
    }

    const rawItems = localStorage.getItem(STORAGE_KEY);
    if (rawItems === null) {
      state.items = buildSampleItems();
      saveItems();
    } else {
      try {
        const parsed = JSON.parse(rawItems);
        state.items = Array.isArray(parsed) ? parsed.filter(isValidItem) : [];
      } catch (_) {
        state.items = [];
      }
    }

    els.alertDaysInput.value = String(state.alertDays);
  }

  function isValidItem(item) {
    return (
      item &&
      typeof item.name === "string" &&
      item.name.trim().length > 0 &&
      typeof item.expiryDate === "string" &&
      parseLocalDate(item.expiryDate) !== null
    );
  }

  function isSafeImageDataUrl(val) {
    return typeof val === "string" && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(val);
  }

  function dataUrlByteSize(dataUrl) {
    const base64 = String(dataUrl || "").split(",")[1] || "";
    return Math.round((base64.length * 3) / 4);
  }

  function loadImageElement(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read image file"));
      };
      img.src = url;
    });
  }

  async function compressImageFile(file) {
    const img = await loadImageElement(file);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable");

    const attempts = [
      { maxDim: 420, quality: 0.74 },
      { maxDim: 360, quality: 0.62 },
      { maxDim: 280, quality: 0.52 }
    ];

    let bestUrl = "";
    for (const { maxDim, quality } of attempts) {
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Prefer WebP when supported, otherwise JPEG
      let candidate = canvas.toDataURL("image/webp", quality);
      if (!candidate.startsWith("data:image/webp")) {
        candidate = canvas.toDataURL("image/jpeg", quality);
      }
      bestUrl = candidate;
      if (dataUrlByteSize(candidate) <= 65 * 1024) {
        break;
      }
    }

    if (dataUrlByteSize(bestUrl) > 180 * 1024) {
      throw new Error("Image is still too large after compression");
    }
    return bestUrl;
  }

  function setDraftImage(dataUrl) {
    const valid = isSafeImageDataUrl(dataUrl) ? dataUrl : "";
    state.draftImageData = valid;
    if (valid) {
      const kb = Math.max(1, Math.round(dataUrlByteSize(valid) / 1024));
      els.itemImagePreview.src = valid;
      els.itemImagePreviewWrap.classList.remove("hidden");
      els.removeImageBtn.classList.remove("hidden");
      els.itemImageMeta.textContent = `Ready (${kb} KB compressed)`;
    } else {
      els.itemImagePreview.removeAttribute("src");
      els.itemImagePreviewWrap.classList.add("hidden");
      els.removeImageBtn.classList.add("hidden");
      els.itemImageMeta.textContent = "Auto-compressed (~20–50 KB) — no storage subscription needed";
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
    } catch (_) {
      showToast("Browser local cache is full; data is still synced to Firebase.");
    }
  }

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ alertDays: state.alertDays }));
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.add("hidden");
    }, 2800);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function highlightMatch(text, query) {
    const safeText = escapeHtml(text);
    if (!query) return safeText;
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedQuery})`, "gi");
    return safeText.replace(regex, '<mark class="hl">$1</mark>');
  }

  function formatQuantity(qty) {
    const num = Number(qty);
    if (!Number.isFinite(num)) return "0";
    return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(2)));
  }

  function getEnrichedItems() {
    return state.items.map((item) => {
      const daysLeft = getDaysUntilExpiry(item.expiryDate);
      const status = getExpiryStatus(daysLeft);
      return { ...item, daysLeft, status };
    });
  }

  function updateCategoryOptions(enriched) {
    const previous = state.category;
    const categories = Array.from(
      new Set(
        enriched
          .map((i) => (i.category || "").trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));

    els.categoryFilter.innerHTML = '<option value="all">All Categories</option>';
    for (const cat of categories) {
      const opt = document.createElement("option");
      opt.value = cat;
      opt.textContent = cat;
      els.categoryFilter.appendChild(opt);
    }

    if (previous !== "all" && categories.includes(previous)) {
      els.categoryFilter.value = previous;
    } else {
      state.category = "all";
      els.categoryFilter.value = "all";
    }
  }

  function updateStatsAndAlert(enriched) {
    let kitchenCount = 0;
    let storageCount = 0;
    const expiredItems = [];
    const soonItems = [];
    let freshCount = 0;

    for (const item of enriched) {
      if (item.location === "Kitchen") kitchenCount++;
      else storageCount++;

      if (item.status === "expired") expiredItems.push(item);
      else if (item.status === "soon") soonItems.push(item);
      else freshCount++;
    }

    els.statTotal.textContent = String(enriched.length);
    els.statLocations.textContent = `${kitchenCount} Kitchen · ${storageCount} Storage`;
    els.statExpired.textContent = String(expiredItems.length);
    els.statSoon.textContent = String(soonItems.length);
    els.statSoonMeta.textContent = `Within ${state.alertDays} day${state.alertDays === 1 ? "" : "s"}`;
    els.statFresh.textContent = String(freshCount);

    els.statCards.forEach((card) => {
      const filterVal = card.dataset.statusFilter;
      card.classList.toggle("active-stat", state.status === filterVal);
    });

    const urgentCount = expiredItems.length + soonItems.length;
    const urgentKey = `${expiredItems.map((i) => i.id).sort().join(",")}|${soonItems.map((i) => i.id).sort().join(",")}|${state.alertDays}`;

    if (urgentCount > 0 && state.alertDismissedKey !== urgentKey) {
      els.alertBanner.classList.remove("hidden");
      els.alertBanner.classList.toggle("has-expired", expiredItems.length > 0);

      const parts = [];
      if (expiredItems.length > 0) {
        const names = expiredItems.slice(0, 3).map((i) => i.name).join(", ");
        const extra = expiredItems.length > 3 ? ` +${expiredItems.length - 3} more` : "";
        parts.push(`${expiredItems.length} expired (${names}${extra})`);
      }
      if (soonItems.length > 0) {
        const names = soonItems.slice(0, 3).map((i) => i.name).join(", ");
        const extra = soonItems.length > 3 ? ` +${soonItems.length - 3} more` : "";
        parts.push(`${soonItems.length} expiring within ${state.alertDays} days (${names}${extra})`);
      }

      els.alertTitle.textContent =
        expiredItems.length > 0 ? "Action Needed: Expired & Expiring Items" : "Upcoming Expiry Alert";
      els.alertMessage.textContent = parts.join(" · ");
    } else {
      els.alertBanner.classList.add("hidden");
    }

    maybeSendBrowserNotification(expiredItems, soonItems, urgentKey);
  }

  function maybeSendBrowserNotification(expiredItems, soonItems, urgentKey) {
    if (!("Notification" in window)) return;
    updateNotifyButton();
    if (Notification.permission !== "granted") return;

    const totalUrgent = expiredItems.length + soonItems.length;
    if (totalUrgent === 0) return;

    const todayKey = `${formatDateISO(todayMidnight())}:${urgentKey}`;
    if (state.lastNotifiedKey === todayKey) return;
    state.lastNotifiedKey = todayKey;

    const lines = [];
    if (expiredItems.length) lines.push(`${expiredItems.length} expired`);
    if (soonItems.length) lines.push(`${soonItems.length} expiring within ${state.alertDays} days`);

    try {
      new Notification("Pantry & Storage Expiry Alert", {
        body: `${lines.join(" and ")}: ${[...expiredItems, ...soonItems]
          .slice(0, 4)
          .map((i) => i.name)
          .join(", ")}`
      });
    } catch (_) {
      // Ignore environments that block direct Notification constructor
    }
  }

  function updateNotifyButton() {
    if (!("Notification" in window)) {
      els.notifyBtn.classList.add("hidden");
      return;
    }
    if (Notification.permission === "granted") {
      els.notifyBtnText.textContent = "Alerts On";
      els.notifyBtn.title = "Browser expiry notifications are enabled";
    } else if (Notification.permission === "denied") {
      els.notifyBtnText.textContent = "Alerts Blocked";
      els.notifyBtn.title = "Allow notifications in browser site settings";
    } else {
      els.notifyBtnText.textContent = "Enable Alerts";
      els.notifyBtn.title = "Enable browser expiry notifications";
    }
  }

  function filterAndSortItems(enriched) {
    const q = state.search.trim().toLowerCase();

    const filtered = enriched.filter((item) => {
      if (state.location !== "all" && item.location !== state.location) return false;
      if (state.category !== "all" && (item.category || "") !== state.category) return false;

      if (state.status === "urgent") {
        if (item.status !== "expired" && item.status !== "soon") return false;
      } else if (state.status !== "all" && item.status !== state.status) {
        return false;
      }

      if (q) {
        const haystack = [
          item.name,
          item.category,
          item.location,
          item.notes,
          item.expiryDate,
          formatDisplayDate(item.expiryDate)
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      switch (state.sort) {
        case "expiry-desc":
          return b.daysLeft - a.daysLeft || a.name.localeCompare(b.name);
        case "name-asc":
          return a.name.localeCompare(b.name);
        case "qty-asc":
          return Number(a.quantity) - Number(b.quantity) || a.daysLeft - b.daysLeft;
        case "added-desc":
          return (b.createdAt || 0) - (a.createdAt || 0);
        case "expiry-asc":
        default:
          return a.daysLeft - b.daysLeft || a.name.localeCompare(b.name);
      }
    });

    return filtered;
  }

  function render() {
    const enriched = getEnrichedItems();
    updateCategoryOptions(enriched);
    updateStatsAndAlert(enriched);

    const visible = filterAndSortItems(enriched);
    const query = state.search.trim();

    els.clearSearchBtn.classList.toggle("hidden", query.length === 0);
    els.resultCount.textContent = `${visible.length} item${visible.length === 1 ? "" : "s"}`;

    if (state.location === "all") {
      els.listHeading.textContent = "Available Items";
    } else {
      els.listHeading.textContent = `${state.location} Items`;
    }

    if (visible.length === 0) {
      els.itemsContainer.innerHTML = "";
      els.emptyState.classList.remove("hidden");

      const hasFilters =
        query.length > 0 ||
        state.location !== "all" ||
        state.category !== "all" ||
        state.status !== "all";

      if (state.items.length === 0) {
        els.emptyTitle.textContent = "Your pantry & storage list is empty";
        els.emptyDesc.textContent =
          "Add goods from your kitchen or storage room to keep track of stock and expiry dates.";
        els.emptyResetFiltersBtn.classList.add("hidden");
      } else if (hasFilters) {
        els.emptyTitle.textContent = "No matching items";
        els.emptyDesc.textContent =
          "Try clearing your search text or changing the room, category, or status filters.";
        els.emptyResetFiltersBtn.classList.remove("hidden");
      }
      return;
    }

    els.emptyState.classList.add("hidden");
    els.itemsContainer.innerHTML = visible
      .map((item) => {
        const locClass = item.location === "Kitchen" ? "badge-kitchen" : "badge-storage";
        const catBadge = item.category
          ? `<span class="badge badge-category">${highlightMatch(item.category, query)}</span>`
          : "";
        const notesHtml = item.notes
          ? `<p class="item-notes">📝 ${highlightMatch(item.notes, query)}</p>`
          : "";
        const photoHtml = isSafeImageDataUrl(item.imageData)
          ? `<button class="item-thumb-btn" type="button" data-action="preview-photo" aria-label="View photo of ${escapeHtml(item.name)}">
               <img src="${item.imageData}" alt="${escapeHtml(item.name)}" loading="lazy" />
             </button>`
          : "";

        return `
          <article class="item-card status-${item.status}" data-id="${escapeHtml(item.id)}">
            ${photoHtml}
            <div class="card-top">
              <div>
                <h3 class="item-name">${highlightMatch(item.name, query)}</h3>
                <div class="badges" style="margin-top:6px;">
                  <span class="badge ${locClass}">${escapeHtml(item.location)}</span>
                  ${catBadge}
                </div>
              </div>
              <span class="expiry-pill status-${item.status}">${escapeHtml(formatRelativeExpiry(item.daysLeft))}</span>
            </div>

            <div class="card-details">
              <span>Expires: <strong>${escapeHtml(formatDisplayDate(item.expiryDate))}</strong></span>
              <div class="qty-control" aria-label="Adjust quantity">
                <button class="qty-btn" type="button" data-action="dec" aria-label="Decrease quantity">−</button>
                <span class="qty-text">${escapeHtml(formatQuantity(item.quantity))} ${escapeHtml(item.unit || "pcs")}</span>
                <button class="qty-btn" type="button" data-action="inc" aria-label="Increase quantity">+</button>
              </div>
            </div>

            ${notesHtml}

            <div class="card-actions">
              <button class="card-action-btn" type="button" data-action="edit">Edit</button>
              <button class="card-action-btn delete" type="button" data-action="delete">Delete</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function openModal(item = null) {
    els.itemForm.reset();
    els.itemImageInput.value = "";
    if (item) {
      els.modalTitle.textContent = "Edit Item";
      els.itemId.value = item.id;
      els.itemName.value = item.name;
      els.itemLocation.value = item.location;
      els.itemCategory.value = item.category || "";
      els.itemQty.value = String(item.quantity);
      els.itemUnit.value = item.unit || "pcs";
      els.itemExpiry.value = item.expiryDate;
      els.itemNotes.value = item.notes || "";
      setDraftImage(item.imageData || "");
    } else {
      els.modalTitle.textContent = "Add Item";
      els.itemId.value = "";
      els.itemLocation.value = state.location === "all" ? "Kitchen" : state.location;
      els.itemQty.value = "1";
      els.itemUnit.value = "pcs";
      els.itemExpiry.value = addDaysISO(7);
      setDraftImage("");
    }

    if (typeof els.itemModal.showModal === "function") {
      els.itemModal.showModal();
    } else {
      els.itemModal.setAttribute("open", "");
    }
    setTimeout(() => els.itemName.focus(), 40);
  }

  function closeModal() {
    if (typeof els.itemModal.close === "function") {
      els.itemModal.close();
    } else {
      els.itemModal.removeAttribute("open");
    }
  }

  function resetAllFilters() {
    state.search = "";
    state.location = "all";
    state.category = "all";
    state.status = "all";
    els.searchInput.value = "";
    els.categoryFilter.value = "all";
    els.statusFilter.value = "all";
    els.locationBtns.forEach((b) => b.classList.toggle("active", b.dataset.location === "all"));
    render();
  }

  function bindEvents() {
    els.searchInput.addEventListener("input", (e) => {
      state.search = e.target.value;
      render();
    });

    els.clearSearchBtn.addEventListener("click", () => {
      state.search = "";
      els.searchInput.value = "";
      els.searchInput.focus();
      render();
    });

    document.addEventListener("keydown", (e) => {
      if (
        e.key === "/" &&
        document.activeElement !== els.searchInput &&
        !els.itemModal.open &&
        !els.firebaseModal.open
      ) {
        const tag = (document.activeElement && document.activeElement.tagName) || "";
        if (!["INPUT", "TEXTAREA", "SELECT"].includes(tag)) {
          e.preventDefault();
          els.searchInput.focus();
        }
      } else if (e.key === "Escape" && document.activeElement === els.searchInput && state.search) {
        state.search = "";
        els.searchInput.value = "";
        render();
      }
    });

    els.locationBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.location = btn.dataset.location;
        els.locationBtns.forEach((b) => b.classList.toggle("active", b === btn));
        render();
      });
    });

    els.categoryFilter.addEventListener("change", (e) => {
      state.category = e.target.value;
      render();
    });

    els.statusFilter.addEventListener("change", (e) => {
      state.status = e.target.value;
      render();
    });

    els.statCards.forEach((card) => {
      card.addEventListener("click", () => {
        const targetStatus = card.dataset.statusFilter;
        state.status = state.status === targetStatus && targetStatus !== "all" ? "all" : targetStatus;
        els.statusFilter.value = state.status;
        render();
      });
    });

    els.sortSelect.addEventListener("change", (e) => {
      state.sort = e.target.value;
      render();
    });

    els.alertDaysInput.addEventListener("change", (e) => {
      const val = Math.max(1, Math.min(90, Math.round(Number(e.target.value) || 7)));
      state.alertDays = val;
      els.alertDaysInput.value = String(val);
      state.alertDismissedKey = "";
      saveSettings();
      render();
    });

    els.viewUrgentBtn.addEventListener("click", () => {
      state.status = "urgent";
      els.statusFilter.value = "urgent";
      render();
    });

    els.dismissAlertBtn.addEventListener("click", () => {
      const enriched = getEnrichedItems();
      const expiredIds = enriched.filter((i) => i.status === "expired").map((i) => i.id).sort().join(",");
      const soonIds = enriched.filter((i) => i.status === "soon").map((i) => i.id).sort().join(",");
      state.alertDismissedKey = `${expiredIds}|${soonIds}|${state.alertDays}`;
      els.alertBanner.classList.add("hidden");
    });

    els.addItemBtn.addEventListener("click", () => openModal());
    els.emptyAddBtn.addEventListener("click", () => openModal());
    els.emptyResetFiltersBtn.addEventListener("click", resetAllFilters);

    els.closeModalBtn.addEventListener("click", closeModal);
    els.cancelModalBtn.addEventListener("click", closeModal);
    els.itemModal.addEventListener("click", (e) => {
      if (e.target === els.itemModal) closeModal();
    });

    els.closePhotoModalBtn.addEventListener("click", () => {
      if (typeof els.photoModal.close === "function") els.photoModal.close();
      else els.photoModal.removeAttribute("open");
    });
    els.photoModal.addEventListener("click", (e) => {
      if (e.target === els.photoModal) {
        if (typeof els.photoModal.close === "function") els.photoModal.close();
        else els.photoModal.removeAttribute("open");
      }
    });

    els.itemImageInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Please select an image file");
        return;
      }
      els.itemImageMeta.textContent = "Compressing photo...";
      try {
        const compressed = await compressImageFile(file);
        setDraftImage(compressed);
      } catch (err) {
        setDraftImage(state.draftImageData);
        showToast(err?.message || "Could not process image");
      }
      e.target.value = "";
    });

    els.removeImageBtn.addEventListener("click", () => {
      els.itemImageInput.value = "";
      setDraftImage("");
    });

    els.itemForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = els.itemName.value.trim();
      const expiryDate = els.itemExpiry.value;
      if (!name || !expiryDate) return;

      const qtyNum = Math.max(0, Number(els.itemQty.value) || 0);
      const id = els.itemId.value;
      const payload = {
        id: id || createId(),
        name,
        location: els.itemLocation.value,
        category: els.itemCategory.value.trim(),
        quantity: qtyNum,
        unit: els.itemUnit.value.trim() || "pcs",
        expiryDate,
        notes: els.itemNotes.value.trim(),
        imageData: state.draftImageData || "",
        createdAt: Date.now()
      };

      if (id) {
        const idx = state.items.findIndex((item) => item.id === id);
        if (idx !== -1) {
          payload.createdAt = state.items[idx].createdAt || payload.createdAt;
          state.items[idx] = payload;
          showToast(`Updated "${payload.name}"`);
        }
      } else {
        state.items.unshift(payload);
        showToast(`Added "${payload.name}" to ${payload.location}`);
      }

      state.alertDismissedKey = "";
      saveItems();
      if (firebaseSync.connected) {
        firebaseSync.upsertItem(payload).catch((err) => {
          showToast(`Cloud save failed: ${err.message}`);
        });
      }
      closeModal();
      render();
    });

    els.itemsContainer.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const card = btn.closest(".item-card");
      if (!card) return;
      const id = card.dataset.id;
      const idx = state.items.findIndex((i) => i.id === id);
      if (idx === -1) return;

      const item = state.items[idx];
      const action = btn.dataset.action;

      if (action === "inc") {
        item.quantity = Number((Number(item.quantity) + 1).toFixed(2));
        saveItems();
        if (firebaseSync.connected) {
          firebaseSync.upsertItem(item).catch((err) => showToast(`Sync failed: ${err.message}`));
        }
        render();
      } else if (action === "dec") {
        item.quantity = Math.max(0, Number((Number(item.quantity) - 1).toFixed(2)));
        saveItems();
        if (firebaseSync.connected) {
          firebaseSync.upsertItem(item).catch((err) => showToast(`Sync failed: ${err.message}`));
        }
        render();
      } else if (action === "edit") {
        openModal(item);
      } else if (action === "preview-photo") {
        if (isSafeImageDataUrl(item.imageData)) {
          els.photoModalTitle.textContent = item.name;
          els.photoModalImg.src = item.imageData;
          if (typeof els.photoModal.showModal === "function") els.photoModal.showModal();
          else els.photoModal.setAttribute("open", "");
        }
      } else if (action === "delete") {
        state.items.splice(idx, 1);
        saveItems();
        if (firebaseSync.connected) {
          firebaseSync.deleteItem(item.id).catch((err) => showToast(`Cloud delete failed: ${err.message}`));
        }
        showToast(`Removed "${item.name}"`);
        render();
      }
    });

    els.notifyBtn.addEventListener("click", async () => {
      if (!("Notification" in window)) {
        showToast("Browser notifications are not supported here");
        return;
      }
      if (Notification.permission === "granted") {
        state.lastNotifiedKey = "";
        const enriched = getEnrichedItems();
        const expired = enriched.filter((i) => i.status === "expired");
        const soon = enriched.filter((i) => i.status === "soon");
        if (expired.length + soon.length === 0) {
          showToast("Alerts active — no items are expired or expiring soon!");
        } else {
          maybeSendBrowserNotification(expired, soon, "manual");
          showToast("Sent expiry alert notification");
        }
        return;
      }
      const perm = await Notification.requestPermission();
      updateNotifyButton();
      if (perm === "granted") {
        state.lastNotifiedKey = "";
        showToast("Expiry notifications enabled");
        render();
      } else {
        showToast("Notification permission not granted");
      }
    });

    els.exportBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.items, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pantry-inventory-${formatDateISO(todayMidnight())}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Inventory exported as JSON");
    });

    els.importInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "[]"));
          if (!Array.isArray(parsed)) throw new Error("Invalid format");
          const valid = parsed.filter(isValidItem).map((item) => ({
            ...item,
            id: item.id || createId(),
            location: item.location === "Storage Room" ? "Storage Room" : "Kitchen",
            quantity: Math.max(0, Number(item.quantity) || 1),
            unit: item.unit || "pcs",
            category: item.category || "",
            notes: item.notes || "",
            imageData: isSafeImageDataUrl(item.imageData) ? item.imageData : ""
          }));
          if (valid.length === 0) {
            showToast("No valid items found in file");
            return;
          }
          const prevIds = state.items.map((i) => i.id);
          state.items = valid;
          state.alertDismissedKey = "";
          saveItems();
          if (firebaseSync.connected) {
            firebaseSync.replaceAll(valid).catch((err) => {
              showToast(`Cloud import failed: ${err.message}`);
            });
          }
          render();
          showToast(`Imported ${valid.length} items`);
        } catch (_) {
          showToast("Could not import JSON file");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });

    els.resetDemoBtn.addEventListener("click", () => {
      const prevIds = state.items.map((i) => i.id);
      const samples = buildSampleItems();
      state.items = samples;
      state.alertDismissedKey = "";
      saveItems();
      if (firebaseSync.connected) {
        firebaseSync.replaceAll(samples).catch((err) => {
          showToast(`Cloud sync failed: ${err.message}`);
        });
      }
      resetAllFilters();
      showToast("Loaded sample kitchen & storage items");
    });

    els.clearAllBtn.addEventListener("click", () => {
      if (state.items.length === 0) return;
      if (window.confirm("Remove all items from your inventory?")) {
        const prevIds = state.items.map((i) => i.id);
        state.items = [];
        saveItems();
        if (firebaseSync.connected) {
          firebaseSync.replaceAll([]).catch((err) => {
            showToast(`Cloud clear failed: ${err.message}`);
          });
        }
        render();
        showToast("Cleared all items");
      }
    });

    els.cloudSyncBtn.addEventListener("click", openFirebaseModal);
    els.closeFirebaseModalBtn.addEventListener("click", closeFirebaseModal);
    els.firebaseModal.addEventListener("click", (e) => {
      if (e.target === els.firebaseModal) closeFirebaseModal();
    });

    els.fbPasteInput.addEventListener("input", () => {
      try {
        const parsed = parseFirebaseConfigSnippet(els.fbPasteInput.value);
        if (parsed && typeof parsed === "object") {
          if (parsed.databaseURL) els.fbDatabaseURL.value = parsed.databaseURL;
          if (parsed.apiKey) els.fbApiKey.value = parsed.apiKey;
          if (parsed.projectId) els.fbProjectId.value = parsed.projectId;
          if (parsed.appId) els.fbAppId.value = parsed.appId;
        }
      } catch (_) {
        // Wait until user finishes pasting valid object
      }
    });

    els.firebaseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const config = {
        databaseURL: els.fbDatabaseURL.value.trim(),
        apiKey: els.fbApiKey.value.trim(),
        projectId: els.fbProjectId.value.trim(),
        appId: els.fbAppId.value.trim()
      };
      const dbPath = els.fbCollection.value.trim() || DEFAULT_DB_PATH;

      if (!isFirebaseConfigValid(config)) {
        setSyncState("error", "Please enter a valid Realtime Database URL (https://...).");
        return;
      }

      saveFirebaseConfig(config, dbPath);
      connectToFirebase(config, dbPath);
      showToast("Connecting to Firebase Realtime Database...");
    });

    els.fbPushLocalBtn.addEventListener("click", async () => {
      if (!firebaseSync.connected) {
        showToast("Connect to Firebase first");
        return;
      }
      try {
        const count = await firebaseSync.pushAll(state.items);
        showToast(`Pushed ${count} item${count === 1 ? "" : "s"} to Firebase`);
      } catch (err) {
        setSyncState("error", err.message);
        showToast(`Push failed: ${err.message}`);
      }
    });

    els.fbDisconnectBtn.addEventListener("click", () => {
      firebaseSync.disconnect();
      localStorage.setItem(FIREBASE_STORAGE_KEY, JSON.stringify({ disabled: true }));
      state.firebaseConfig = null;
      state.firebaseCollection = DEFAULT_DB_PATH;
      setSyncState("local");
      closeFirebaseModal();
      showToast("Switched to local browser storage");
    });
  }

  function loadFirebaseSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(FIREBASE_STORAGE_KEY) || "null");
      if (saved && saved.disabled) {
        return;
      }
      if (saved && isFirebaseConfigValid(saved.config)) {
        state.firebaseConfig = saved.config;
        state.firebaseCollection = saved.collectionName || DEFAULT_DB_PATH;
        return;
      }
    } catch (_) {
      // Ignore malformed stored Firebase config
    }

    if (isFirebaseConfigValid(DEFAULT_FIREBASE_CONFIG)) {
      state.firebaseConfig = { ...DEFAULT_FIREBASE_CONFIG };
      state.firebaseCollection = DEFAULT_DB_PATH;
    }
  }

  function saveFirebaseConfig(config, collectionName) {
    state.firebaseConfig = config;
    state.firebaseCollection = collectionName;
    localStorage.setItem(
      FIREBASE_STORAGE_KEY,
      JSON.stringify({ config, collectionName })
    );
  }

  function setSyncState(status, errorMessage = "") {
    state.syncStatus = status;
    state.syncError = errorMessage;

    els.cloudSyncBtn.classList.remove("is-connecting", "is-connected", "is-error");
    els.firebaseStatusBox.classList.remove("is-connected", "is-error");

    if (status === "connecting") {
      els.cloudSyncBtn.classList.add("is-connecting");
      els.cloudSyncText.textContent = "Connecting...";
      els.firebaseStatusBox.textContent = "Connecting to Firebase Realtime Database...";
      els.fbPushLocalBtn.disabled = true;
    } else if (status === "connected") {
      els.cloudSyncBtn.classList.add("is-connected");
      els.cloudSyncText.textContent = "Firebase Synced";
      els.firebaseStatusBox.classList.add("is-connected");
      els.firebaseStatusBox.textContent = `Connected to ${state.firebaseConfig?.databaseURL} (path: /${state.firebaseCollection}).`;
      els.fbPushLocalBtn.disabled = false;
    } else if (status === "error") {
      els.cloudSyncBtn.classList.add("is-error");
      els.cloudSyncText.textContent = "Sync Error";
      els.firebaseStatusBox.classList.add("is-error");
      els.firebaseStatusBox.textContent = `Firebase error: ${errorMessage || "Check databaseURL & Realtime Database rules."}`;
      els.fbPushLocalBtn.disabled = !firebaseSync.connected;
    } else {
      els.cloudSyncText.textContent = "Local Only";
      els.firebaseStatusBox.textContent =
        "Not connected — items are saved in browser storage only.";
      els.fbPushLocalBtn.disabled = true;
    }
  }

  function connectToFirebase(config, collectionName) {
    setSyncState("connecting");
    try {
      firebaseSync.connect(config, collectionName, {
        onItems: (remoteItems, { isFirstSnapshot }) => {
          setSyncState("connected");
          if (remoteItems.length === 0 && isFirstSnapshot && state.items.length > 0) {
            showToast("Firebase connected! Database is empty — click 'Push Local Items' to upload.");
            return;
          }
          state.items = remoteItems.filter(isValidItem);
          saveItems();
          render();
        },
        onError: (err) => {
          setSyncState("error", err?.message || "Permission or network error");
        }
      });
    } catch (err) {
      setSyncState("error", err?.message || "Invalid Firebase configuration");
    }
  }

  function openFirebaseModal() {
    els.fbPasteInput.value = "";
    const cfg = state.firebaseConfig || DEFAULT_FIREBASE_CONFIG;
    els.fbDatabaseURL.value = cfg.databaseURL || "";
    els.fbApiKey.value = cfg.apiKey || "";
    els.fbProjectId.value = cfg.projectId || "";
    els.fbAppId.value = cfg.appId || "";
    els.fbCollection.value = state.firebaseCollection || DEFAULT_DB_PATH;
    setSyncState(state.syncStatus, state.syncError);

    if (typeof els.firebaseModal.showModal === "function") {
      els.firebaseModal.showModal();
    } else {
      els.firebaseModal.setAttribute("open", "");
    }
  }

  function closeFirebaseModal() {
    if (typeof els.firebaseModal.close === "function") {
      els.firebaseModal.close();
    } else {
      els.firebaseModal.removeAttribute("open");
    }
  }

  loadState();
  loadFirebaseSettings();
  bindEvents();
  updateNotifyButton();
  render();

  if (state.firebaseConfig && isFirebaseConfigValid(state.firebaseConfig)) {
    connectToFirebase(state.firebaseConfig, state.firebaseCollection);
  } else {
    setSyncState("local");
  }
