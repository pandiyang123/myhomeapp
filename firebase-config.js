// Pre-configured for Firebase project "myapp-21ad9" (Realtime Database).
// If your Realtime Database is in a non-US region (e.g. asia-southeast1 or europe-west1),
// replace `databaseURL` with the exact URL shown at the top of your Firebase Realtime Database Data tab,
// and optionally fill in `apiKey` / `appId` from Firebase Console -> Project Settings.
export const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "myapp-21ad9.firebaseapp.com",
  databaseURL: "https://myapp-21ad9-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "myapp-21ad9",
  storageBucket: "myapp-21ad9.firebasestorage.app",
  messagingSenderId: "",
  appId: ""
};

// Root path in Firebase Realtime Database where kitchen & storage items are stored.
export const DEFAULT_DB_PATH = "pantry_items";
