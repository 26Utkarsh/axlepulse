# AxlePulse — Commercial Fleet Telemetry & Diagnostics OS

**AxlePulse** is a real-time B2B commercial fleet intelligence platform built with React 19, Vite 6, Tailwind CSS 3, Leaflet, and Recharts. Designed for mixed Diesel and Commercial EV fleets across Indian freight corridors (**NH-48**, **NH-44**, **NH-16**), it delivers live GPS tracking, CAN-bus OBD-II diagnostics, unit-economics analytics, and a natural-language **Fleet AI Assistant**.

## Highlights
- **Single-Screen Telemetry Cockpit:** Interactive Leaflet map with official India boundaries (`@india-boundary-corrector/leaflet-layer`), corridor quick-jump & polyline highlighting, smooth mouse/touchpad panning, and a unified **Roster | Live Feed** panel.
- **Real-Time Diagnostics & Fault Injection:** Click **Simulate Fault** in the top bar (or `⌘K` / `Ctrl+K` Command Palette) to inject a live critical OBD-II/EV BMS fault with toast alerts, sidebar badge updates, and `localStorage`-persisted triage (`Schedule Bay`, `Resolve`, `Reopen`).
- **Vehicle Inspector Drawer:** Payload load-factor gauge, live velocity trace sparkline, 4-axle TPMS tire pressure monitoring, CAN-bus DTC triage, and single-unit JSON diagnostic export.
- **Cost & Analytics:** Diesel vs. EV `₹/km` area chart, corridor active vs. idling hours bar chart, blended fleet summary cards, sortable unit economics table (click any row to inspect), and CSV export.
- **Cross-OS & Cross-Device Ready:** Default Light Mode with Dark Mode toggle, OS-aware `⌘K` / `Ctrl+K` Command Palette, `Esc` overlay dismissal, mobile `BottomNav`, PWA manifest, `100dvh` layout, and `ResizeObserver` map resizing.

## Local Setup
```bash
npm install
npm run dev
```

## Production Build & Deploy on Render.com
1. Push the repository to GitHub (`.gitignore` excludes `node_modules/` and `dist/`).
2. Create a **Blueprint** or **Static Site** on Render.com using [render.yaml](render.yaml):
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
3. Optional environment variables:
   - `VITE_GEMINI_API_KEY`: enables live Gemini responses in Fleet AI Assistant (defaults to the built-in local telemetry engine with zero keys).
   - `VITE_CARTO_API_KEY`: enables CartoDB Positron / Dark Matter basemaps (defaults to keyless India-corrected OpenStreetMap tiles).
