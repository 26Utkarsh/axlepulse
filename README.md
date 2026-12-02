<div align="center">

![AxlePulse Hero Banner](docs/banner.png)

# AxlePulse — Commercial Fleet Telemetry & Diagnostics OS

**Real-time B2B Fleet Intelligence, CAN-Bus OBD-II Diagnostics & Predictive AI Operations**

[![Live Demo](https://img.shields.io/badge/LIVE%20DEMO-axlepulse--fleet--os.onrender.com-10B981?style=for-the-badge&logo=render&logoColor=white)](https://axlepulse-fleet-os.onrender.com)
[![GitHub Repo](https://img.shields.io/badge/GITHUB-26Utkarsh%2Faxlepulse-2563EB?style=for-the-badge&logo=github&logoColor=white)](https://github.com/26Utkarsh/axlepulse)

![React 19](https://img.shields.io/badge/React_19-06B6D4?style=for-the-badge&logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite_6-8B5CF6?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS_3-0EA5E9?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Leaflet](https://img.shields.io/badge/Leaflet-16A34A?style=for-the-badge&logo=leaflet&logoColor=white)
![Recharts](https://img.shields.io/badge/Recharts-F59E0B?style=for-the-badge&logo=chartdotjs&logoColor=white)

</div>

---

> [!TIP]
> **Try It Live — Zero Setup Required:** Open https://axlepulse-fleet-os.onrender.com, click **Simulate Fault** in the top bar (or press `⌘K` / `Ctrl+K`), and watch live OBD-II fault injection, map markers, toast alerts, and triage workflows update in real time.

## Overview

**AxlePulse** is an interactive connected-vehicle operations dashboard prototype built for mixed **Diesel** and **Commercial EV** fleets operating across India's primary freight corridors (**NH-48**, **NH-44**, and **NH-16**). Currently running on a **simulated client-side telemetry stream** with a crisp industrial Light/Dark interface (`Inter` + `JetBrains Mono` `tabular-nums`), it showcases live GPS tracking, simulated CAN-bus diagnostic triage, unit-economics analytics, and an interactive Fleet AI Assistant.

![India Freight Corridors & Telemetry Coverage](docs/corridors-telemetry.png)

---

## Core Modules

| Module | Color Cue | Key Capabilities |
| :--- | :---: | :--- |
| **Live Operations Cockpit** | ![Blue](https://img.shields.io/badge/-Live%20Map-2563EB?style=flat-square) | Single-screen desktop layout with interactive Leaflet map, corridor polyline highlighting, and unified **Roster \| Live Feed** panel. |
| **Vehicle Inspector Drawer** | ![Cyan](https://img.shields.io/badge/-OBD--II%20Inspector-06B6D4?style=flat-square) | Live velocity sparkline, payload load-factor gauge, 4-axle TPMS tire pressure grid, DTC triage (`Schedule Service` / `Resolve` / `Reopen`), and JSON log export. |
| **Simulate Fault Trigger** | ![Red](https://img.shields.io/badge/-Fault%20Injection-EF4444?style=flat-square) | Injects realistic Diesel & EV BMS critical codes (`P0118`, `P0087`, `C1234`, `P0A7F`, `P0A1F`) on active trucks with live toast notifications. |
| **Cost & Analytics** | ![Emerald](https://img.shields.io/badge/-Unit%20Economics-10B981?style=flat-square) | 30-day Diesel vs. EV `₹/km` `AreaChart`, corridor active vs. idle `BarChart`, blended savings KPIs, sortable table, and CSV download. |
| **Diagnostics & Alerts** | ![Amber](https://img.shields.io/badge/-Triage%20Queue-F59E0B?style=flat-square) | Filterable workflow queue (`All`, `Open`, `Scheduled`, `Resolved`) with `localStorage` persistence and global search filtering. |
| **Fleet AI Assistant** | ![Violet](https://img.shields.io/badge/-Fleet%20AI-8B5CF6?style=flat-square) | Natural-language telemetry assistant returning clickable `Inspect [Plate] →` buttons. Works out of the box with zero API keys. |

---

## Architecture & Telemetry Data Flow

```mermaid
flowchart LR
    A["CAN-Bus Telemetry Hook<br/>(useFleetTelemetry · 2.5s)"] --> B["Live Fleet State &<br/>Incident Event Log"]
    A --> C["localStorage<br/>Alert Triage Persistence"]
    B --> D["Leaflet Map<br/>India-Corrected PMTiles"]
    B --> E["Unified Roster &<br/>Live Incident Feed"]
    B --> F["Recharts Analytics<br/>& CSV/JSON Export"]
    B --> G["Fleet AI Engine<br/>(Local + Optional Gemini)"]
    D --> H["Vehicle Inspector Drawer"]
    E --> H
    G --> H

    style A fill:#1E3A8A,stroke:#3B82F6,color:#F8FAFC
    style B fill:#0F172A,stroke:#06B6D4,color:#F8FAFC
    style C fill:#312E81,stroke:#8B5CF6,color:#F8FAFC
    style D fill:#064E3B,stroke:#10B981,color:#F8FAFC
    style E fill:#1E293B,stroke:#64748B,color:#F8FAFC
    style F fill:#78350F,stroke:#F59E0B,color:#F8FAFC
    style G fill:#4C1D95,stroke:#A855F7,color:#F8FAFC
    style H fill:#7F1D1D,stroke:#EF4444,color:#F8FAFC
```

---

## Frontend Engineering Highlights

- **Official India Map Boundaries (Zero API Key):** Uses `@india-boundary-corrector/leaflet-layer` with a self-hosted PMTiles dataset (`public/india_boundary_corrections.pmtiles`) over OpenStreetMap tiles so **Jammu & Kashmir** and **Ladakh** render strictly within official Indian borders in both Light and Dark themes.
- **Smooth All-Direction Panning:** Disables accidental scroll-wheel/pinch zooming over the map canvas (`scrollWheelZoom: false`) while enabling 360° click-and-drag, keyboard arrows, and two-finger touchpad panning (`map.panBy`), plus a `ResizeObserver` for zero clipped tiles.
- **Battery & Performance Conscious:** Telemetry ticks automatically pause when `document.hidden` is true, and Vite splits production bundles cleanly into `vendor`, `charts`, `maps`, and `index` chunks.
- **Cross-OS & Mobile Ergonomics:** Light Mode default with persistent Dark Mode toggle, `⌘K` / `Ctrl+K` Command Palette with arrow-key navigation, `Esc` overlay dismissal, `100dvh` viewport sizing, `env(safe-area-inset-*)` support, and a mobile `BottomNav`.

---

## Project Structure

```text
axlepulse/
├── docs/
│   ├── banner.svg                        # README hero visual
│   └── corridors-telemetry.svg           # Corridor coverage graphic
├── public/
│   ├── favicon.svg
│   ├── india_boundary_corrections.pmtiles
│   └── manifest.webmanifest
├── src/
│   ├── components/
│   │   ├── AiAssistantView.jsx           # Diagnostics chat + Inspect [Plate] actions
│   │   ├── AlertsView.jsx                # Filterable OBD-II DTC workflow queue
│   │   ├── AnalyticsView.jsx             # Recharts Area/Bar charts + sortable table
│   │   ├── BottomNav.jsx                 # Mobile bottom navigation bar
│   │   ├── CommandPalette.jsx            # Cmd/Ctrl+K command palette
│   │   ├── ErrorBoundary.jsx             # Top-level error fallback
│   │   ├── FleetMap.jsx                  # Leaflet map, corridors, panning & markers
│   │   ├── KpiStrip.jsx                  # Live fleet KPI summary cards
│   │   ├── Sidebar.jsx                   # Navigation, Freight Corridors & Powertrain Mix
│   │   ├── ToastStack.jsx                # Toast notifications (alert / success / info)
│   │   ├── TopBar.jsx                    # Search, Quick Jump, Simulate Fault, Live & Theme
│   │   ├── VehicleDrawer.jsx             # Slide-over unit inspector & JSON export
│   │   └── VehicleList.jsx               # Unified Roster | Live Feed right-hand panel
│   ├── data/fleetSeed.js                 # Corridors, vehicles & historical series
│   ├── hooks/
│   │   ├── useFleetTelemetry.js          # Telemetry loop, fault injection & triage state
│   │   ├── useTheme.js                   # Light-first theme persistence
│   │   └── useToast.js                   # Toast queue hook
│   └── services/
│       ├── aiAssistant.js                # Local query engine + optional Gemini API
│       └── csvExport.js                  # Fleet CSV & unit JSON export utilities
├── render.yaml                           # Render.com static site blueprint
└── vite.config.js                        # Manual chunk splitting configuration
```

---

## Quick Start

```bash
git clone https://github.com/26Utkarsh/axlepulse.git
cd axlepulse
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

---

## Deployment on Render.com

Deployed via [`render.yaml`](render.yaml):
- **Runtime:** `static`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `./dist`
- **SPA Rewrite:** `/* -> /index.html`

> [!NOTE]
> **Optional Environment Variables:** AxlePulse works 100% without API keys. You can optionally set `VITE_GEMINI_API_KEY` (for live Google Gemini responses in Fleet AI Assistant) or `VITE_CARTO_API_KEY` (for CartoDB Positron / Dark Matter tiles).
