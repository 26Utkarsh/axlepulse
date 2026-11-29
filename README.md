# AxlePulse — Commercial Fleet Telemetry & Diagnostics OS

[![Live Demo](https://img.shields.io/badge/Live%20Demo-axlepulse--fleet--os.onrender.com-2563EB?style=flat-square)](https://axlepulse-fleet-os.onrender.com)
[![React](https://img.shields.io/badge/React-19-0F172A?style=flat-square&logo=react)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-6-0F172A?style=flat-square&logo=vite)](https://vite.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-0F172A?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Leaflet](https://img.shields.io/badge/Leaflet-1.9-0F172A?style=flat-square&logo=leaflet)](https://leafletjs.com)

**Live Deployment:** https://axlepulse-fleet-os.onrender.com

**AxlePulse** is a B2B connected-vehicle operations dashboard for managing mixed **Diesel** and **Commercial EV** fleets across major Indian freight corridors (**NH-48**, **NH-44**, **NH-16**). Built with a clean industrial Light/Dark UI (`Inter` + `JetBrains Mono` with `tabular-nums`), it combines live GPS tracking, CAN-bus OBD-II fault diagnostics, unit-economics analytics, and a live-telemetry-bound AI assistant.

---

## Key Capabilities

| Module | What It Does |
| :--- | :--- |
| **Live Operations Cockpit** | Single-screen desktop layout combining KPI cards, an interactive Leaflet map with corridor polyline highlighting, and a unified **Roster \| Live Feed** panel with zero vertical scroll. |
| **Vehicle Inspector Drawer** | Slide-over hardware telemetry drawer with live velocity sparkline, payload load-factor gauge, 4-axle TPMS tire pressure grid, OBD-II DTC triage, and single-unit JSON diagnostic export. |
| **Live Fault Simulation** | One-click **Simulate Fault** trigger in the top bar and `⌘K` / `Ctrl+K` Command Palette that injects realistic Diesel or EV BMS critical DTCs (`P0118`, `P0087`, `C1234`, `P0A7F`, `P0A1F`) with live toast alerts and feed updates. |
| **Diagnostics & Alerts Queue** | Filterable OBD-II triage queue (`All`, `Open`, `Scheduled`, `Resolved`) with `Schedule Bay`, `Resolve`, and `Reopen` actions persisted to `localStorage`. |
| **Cost & Analytics** | Recharts 30-day Diesel vs. EV `₹/km` trend `AreaChart`, corridor active vs. idling `BarChart`, blended unit-economics KPIs, corridor-filtered sortable table, and full fleet CSV export. |
| **Fleet AI Assistant** | Natural-language operational assistant bound to live vehicle & alert state, returning clickable `Inspect [Plate] →` jump buttons. Works with zero API keys via a deterministic local query engine, with optional `VITE_GEMINI_API_KEY` support. |
| **Command Palette (`⌘K` / `Ctrl+K`)** | Keyboard-navigable (`↑`, `↓`, `Enter`, `Esc`) quick-jump palette for vehicles, tabs, theme switching, fault simulation, and CSV export. |

---

## Frontend Engineering Highlights

- **Zero-API-Key Map with Official India Boundaries:** Uses OpenStreetMap tiles paired with `@india-boundary-corrector/leaflet-layer` and a self-hosted PMTiles dataset (`public/india_boundary_corrections.pmtiles`) so Jammu & Kashmir and Ladakh render strictly within official Indian boundaries in both Light and Dark modes.
- **Ergonomic Map Panning & Viewport Reflow:** Disables accidental scroll-wheel/pinch zooming over the map canvas while enabling smooth 360° click-drag, keyboard arrow navigation, and two-finger touchpad panning (`map.panBy`) alongside a `ResizeObserver` for zero clipped tiles on resize or device rotation.
- **Battery-Conscious Telemetry Stream:** Simulated 2.5-second CAN-bus telemetry ticks automatically pause when the browser tab is hidden (`document.hidden`) and can be paused/resumed manually from the header.
- **Cross-OS & Mobile Support:** Default Light Mode with persistent Dark Mode toggle (`axlepulse-theme`), `100dvh` layout sizing, `env(safe-area-inset-*)` padding, PWA manifest, `scrollbar-gutter: stable`, `prefers-reduced-motion` support, and a dedicated mobile `BottomNav`.
- **Bundle Optimization:** Vite manual chunking splits `vendor` (`react`, `react-dom`, `scheduler`), `charts` (`recharts`, `d3-*`), and `maps` (`leaflet`, `@india-boundary-corrector`, `pmtiles`) for fast initial loads.

---

## Tech Stack

- **Framework:** React 19, Vite 6
- **Styling:** Tailwind CSS 3.4, Lucide React, Inter & JetBrains Mono
- **Mapping:** Leaflet 1.9.4, `@india-boundary-corrector/leaflet-layer` (PMTiles)
- **Visualization:** Recharts 2.15
- **Hosting:** Render.com Static Site (`render.yaml`)

---

## Project Structure

```text
axlepulse/
├── public/
│   ├── favicon.svg
│   ├── india_boundary_corrections.pmtiles
│   └── manifest.webmanifest
├── src/
│   ├── components/
│   │   ├── AiAssistantView.jsx   # Natural-language diagnostics chat + Inspect buttons
│   │   ├── AlertsView.jsx        # Filterable OBD-II DTC triage queue
│   │   ├── AnalyticsView.jsx     # Recharts Area/Bar charts + sortable unit economics
│   │   ├── BottomNav.jsx         # Mobile bottom tab navigation
│   │   ├── CommandPalette.jsx    # Cmd/Ctrl+K keyboard palette
│   │   ├── ErrorBoundary.jsx     # Top-level render fallback
│   │   ├── FleetMap.jsx          # Leaflet map, India boundaries, corridors & panning
│   │   ├── KpiStrip.jsx          # Live fleet KPI summary cards
│   │   ├── Sidebar.jsx           # Navigation, Freight Corridors & Powertrain Mix
│   │   ├── ToastStack.jsx        # Dismissible alert/success/info toast notifications
│   │   ├── TopBar.jsx            # Global filter, Quick Jump, Simulate Fault, Live & Theme
│   │   ├── VehicleDrawer.jsx     # Slide-over inspector (sparkline, TPMS, DTCs, JSON)
│   │   └── VehicleList.jsx       # Unified Roster | Live Feed right-hand panel
│   ├── data/
│   │   └── fleetSeed.js          # Corridor geometry, vehicle seed & analytics series
│   ├── hooks/
│   │   ├── useFleetTelemetry.js  # Live 2.5s telemetry loop, fault injection & triage state
│   │   ├── useTheme.js           # Light-first theme persistence & meta theme-color sync
│   │   └── useToast.js           # Toast notification queue
│   ├── services/
│   │   ├── aiAssistant.js        # Local telemetry query engine + optional Gemini API
│   │   └── csvExport.js          # Fleet CSV & single-unit diagnostic JSON downloads
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
├── index.html
├── package.json
├── render.yaml
├── tailwind.config.js
└── vite.config.js
```

---

## Local Development

```bash
git clone https://github.com/26Utkarsh/axlepulse.git
cd axlepulse
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

---

## Deployment (Render.com)

This repository includes a preconfigured [`render.yaml`](render.yaml) blueprint:

- **Runtime:** `static`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `./dist`
- **SPA Rewrite:** `/* -> /index.html`

### Optional Environment Variables

AxlePulse runs out of the box with **zero API keys**. If you want to enable optional external integrations:

- `VITE_GEMINI_API_KEY` — Enables live Google Gemini responses in Fleet AI Assistant (falls back automatically to the built-in local telemetry engine when unset).
- `VITE_CARTO_API_KEY` — Enables CartoDB Positron / Dark Matter raster tiles (falls back automatically to keyless India-corrected OpenStreetMap tiles when unset).
