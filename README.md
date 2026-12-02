# SIEM Platform · MITRE Threat Posture

An interactive **MITRE ATT&CK Threat Posture & Detection Coverage** graph visualization built for SIEM/SOAR operations with Angular and GSAP.

It maps an organization's detection coverage across all **14 MITRE ATT&CK Tactics** and lets security teams drill down from executive posture into priority-ranked **Techniques**, **Rules**, **Incidents**, **Alerts**, and **Log sources**.

---

## Screenshots

> Add your screenshots here (see instructions below to upload directly on GitHub or commit into `docs/screenshots/`).

### 1. Organization Overview — 14 MITRE ATT&CK Tactics
<img width="1865" height="979" alt="image" src="https://github.com/user-attachments/assets/1ddde605-654a-43a3-bb31-30356c157497" />


### 2. Tactic Drill-Down — Priority Arc & Security Telemetry
<img width="1865" height="985" alt="image" src="https://github.com/user-attachments/assets/36d6a5d5-ed32-4888-99e4-8800331097ce" />


---

## Key Features

- **Organization Posture Constellation (Screen 1)**
  - Displays all **14 MITRE ATT&CK Tactics** arranged radially around the central **Organization** hub with animated orthogonal paths and staggered radial pulse waves.
  - Global time-window selector (**`15m`**, **`24h`**, **`7d`**, **`30d`**) updates tactic coverage `%` and organization alert totals dynamically.
- **Tactic Drill-Down & Priority Arc (Screen 2)**
  - Smooth GSAP node-to-orb zoom transition into a responsive stage layout (`1360×760` base, expanding cleanly on wide screens).
  - **5 Category Ribbons**: Interactive switching between **Techniques**, **Rules**, **Incidents**, **Alerts**, and **Log sources**, synced with clickable right-panel KPI tiles.
  - **Smart Ranking & Navigation**:
    - **Rules / Incidents / Alerts / Log sources**: Ranked **Top 14** priority items plus a 15th **`Others`** link pointing to the full category queue URL (`/rules`, `/incidents`, `/alerts`, `/log-sources`).
    - **Techniques**: Filters out `0/0` unbuilt techniques and supports bounded rotary wheel scrolling when more than `15` techniques exist.
  - **Context-Aware Operational Badges**:
    - **Techniques**: Enabled vs. available rules (`enabled/available ENABLED` or `N AVAIL · OFF`)
    - **Rules**: Hit volume + severity
    - **Incidents & Alerts**: Severity + workflow status (`NEW`, `OPEN`, `IN PROGRESS`, `PAUSED`)
    - **Log sources**: Live throughput (`EPS`)
- **Security Telemetry & Platform AI Panel**
  - Coverage rating (`Critical Exposure`, `Low Coverage`, `Moderate`, `Strong Coverage`), period-over-period delta indicator, 16-bar telemetry sparkline, and tactic-specific **Platform AI analysis**.

---

## Tech Stack

- **Framework**: Angular `^20.3.0` (`@angular/core`, TypeScript `~5.9.2`)
- **Animations**: GSAP `^3.15.0`
- **Icons**: Lucide Angular `^1.0.0`
- **Styling**: SCSS + custom responsive CSS/SVG masks and gradients

---

## Project Structure

```text
src/
├── index.html          # App title ("SIEM Platform · MITRE Threat Posture")
└── app/
    ├── data.ts         # MITRE tactic coordinates, orthogonal edges, ranked generators & telemetry summary
    ├── app.ts          # Signals, GSAP timelines, rotary scroll logic, responsive stage scaling
    ├── app.html        # Two-screen SVG constellation, tapered ribbons, arc items, and telemetry panel
    └── app.scss        # Dark cosmic styling, responsive layout, severity/status tones
```

---

## Getting Started

### Install dependencies

```bash
npm install
```

### Run development server

```bash
npm start
```

Open `http://localhost:4200/` in your browser.

### Build for production

```bash
npm run build
```

Production bundles are output to `dist/`.

### Run unit tests

```bash
npm test
```

---

## Wiring Real Backend Data

Mock data generators currently live in `src/app/data.ts` (`TACTICS`, `count`, `listFor`, `panelSummary`, `categoryQueueUrl`). Replace those functions with responses from your SIEM API (for example, `GET /graph/overview?lens=tactic&range=24h`) to populate live telemetry and tenant-specific URLs.
