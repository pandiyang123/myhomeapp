# Pantry & Storage Tracker

A lightweight, zero-build web app for tracking kitchen and storage room inventory, quantities, and expiry dates with expiry alerts, instant search, Vercel static hosting, and **Firebase Realtime Database** sync.

## Features
- Separate tracking for **Kitchen** and **Storage Room** items
- Expiry status alerts (**Expired**, **Expiring Soon** within a configurable window, **Fresh**) + optional browser notifications
- Instant search across item name, category, location, notes, and expiry date
- Room, category, and status filters plus sorting
- Quick quantity `−` / `+` controls, JSON export/import, and `localStorage` persistence
- **Item Photos (No Storage Plan Required)**: Upload/capture photos that auto-compress in the browser (~20–50 KB) and sync directly inside Firebase Realtime Database
- **Firebase Realtime Database Sync**: Real-time multi-device sync (`myapp-21ad9-default-rtdb`) + one-click **Push Local Items**

## Firebase Realtime Database Setup
Pre-configured in [`firebase-config.js`](firebase-config.js) for project `myapp-21ad9` (`https://myapp-21ad9-default-rtdb.asia-southeast1.firebasedatabase.app`, path `/pantry_items`).

1. In [Firebase Console → Realtime Database → Rules](https://console.firebase.google.com/project/myapp-21ad9/database/myapp-21ad9-default-rtdb/rules), ensure read/write access is enabled for testing (or scoped to authenticated users for production):
   ```json
   {
     "rules": {
       "pantry_items": {
         ".read": true,
         ".write": true
       }
     }
   }
   ```
2. If your database URL uses a regional domain (for example `.asia-southeast1.firebasedatabase.app` or `.europe-west1.firebasedatabase.app`), update `databaseURL` in [`firebase-config.js`](firebase-config.js) or in the in-app **Firebase Sync** modal.
3. Click **Firebase Synced** in the top bar and click **Push Local Items** to upload your existing items into `/pantry_items`.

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
