# Pantry & Storage Tracker

A lightweight, zero-build web app for tracking kitchen and storage room inventory, quantities, and expiry dates with expiry alerts, instant search, Vercel static hosting, and optional Firebase Cloud Firestore sync.

## Features
- Separate tracking for **Kitchen** and **Storage Room** items
- Expiry status alerts (**Expired**, **Expiring Soon** within a configurable window, **Fresh**) + optional browser notifications
- Instant search across item name, category, location, notes, and expiry date
- Room, category, and status filters plus sorting
- Quick quantity `−` / `+` controls, JSON export/import, and `localStorage` persistence
- **Firebase Cloud Firestore Sync**: Real-time multi-device sync + one-click **Push Local Items**

## Firebase Setup (Cloud Firestore)
1. Create a project in the [Firebase Console](https://console.firebase.google.com/) and enable **Cloud Firestore**.
2. Register a **Web App** in Project Settings and copy your `firebaseConfig`.
3. Either:
   - **Option A (recommended for Vercel)**: Paste your values into [`firebase-config.js`](firebase-config.js) before pushing to GitHub/Vercel so all devices connect automatically, **or**
   - **Option B (in the browser)**: Click **Local Only** in the top bar, paste your `firebaseConfig` into **Firebase Cloud Sync**, click **Save & Connect**, and click **Push Local Items**.

Example Firestore Security Rules (for testing or private household setup):
```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /pantry_items/{itemId} {
      allow read, write: if true;
    }
  }
}
```
> For production use with public URLs, consider adding Firebase Authentication or restricting access rules to authenticated users.

## Deploy to Vercel
1. Push this repository to GitHub (`git push -u origin main`).
2. In [Vercel](https://vercel.com/new), import the GitHub repository with **Framework Preset: Other** (no build command needed).
3. Click **Deploy** (or run `npx vercel --prod`).

## Run Locally
Because the app uses native ES modules (`type="module"`), serve it over HTTP rather than `file://`:
```powershell
python -m http.server 8123
```
Then open `http://localhost:8123`.
