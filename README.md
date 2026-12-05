# Pantry & Storage Tracker

A lightweight, zero-dependency web app for tracking kitchen and storage room inventory, quantities, and expiry dates with expiry alerts and instant search.

## Features
- Separate tracking for **Kitchen** and **Storage Room** items
- Expiry status alerts (**Expired**, **Expiring Soon** within a configurable window, **Fresh**) + optional browser notifications
- Instant search across item name, category, location, notes, and expiry date
- Room, category, and status filters plus sorting
- Quick quantity `−` / `+` controls, JSON export/import, and automatic `localStorage` persistence

## Deploy to Vercel

### Option 1: GitHub + Vercel Dashboard
1. Push this repository to GitHub (`git push -u origin main`).
2. In [Vercel](https://vercel.com/new), import the GitHub repository.
3. Leave **Framework Preset** as **Other**, **Build Command** empty, and **Output Directory** as `.` (or default).
4. Click **Deploy**.

### Option 2: Vercel CLI
```bash
npx vercel --prod
```

## Run Locally
```powershell
python -m http.server 8123
```
Then open `http://localhost:8123`.
