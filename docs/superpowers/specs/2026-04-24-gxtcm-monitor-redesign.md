# GXTCM Monitor Redesign Spec

## Overview

Redesign gxtcm-monitor from a simple file-change watcher into a comprehensive read-only monitoring dashboard that surfaces all structured data from `/usr/local/.gxtcm` — the data directory of the GXTCM enterprise terminal management agent.

**Purpose**: Personal self-audit — understand what GXTCM is monitoring on this machine.

**Layout**: Dark theme, top tab navigation with sub-sidebar for filtering.

## Tech Stack

- **Backend**: Express + better-sqlite3 + chokidar (existing stack, no new dependencies)
- **Frontend**: Vanilla JS, no framework, same dark theme (`#1a1a2e` / `#16213e` / `#e94560`)
- **Data source**: Read-only access to `/usr/local/.gxtcm` files

## Architecture

```
/usr/local/.gxtcm  (read-only)
    ↓
parsers/           (parse raw files into structured data)
    ↓
data/monitor.db    (SQLite cache)
    ↓
src/server.js      (Express API routes)
    ↓
public/            (SPA frontend)
```

### New Backend Modules

- `src/parsers/activity.js` — Parse `tcmuih/actinfo/*` JSON files
- `src/parsers/software.js` — Parse `cache/software_info.json` + `das_extract/apps.json`
- `src/parsers/network.js` — Parse `kvstore/peer_infos`
- `src/parsers/security.js` — Parse `kvstore/weak_passwords`, `anti_ransomware`, `app_url_classes`, `custom_appstore`
- `src/parsers/screen.js` — Scan `largefile/cacheableData/*/screen_record/` for screenshots and videos
- `src/parsers/resource.js` — Collect GXTCM process CPU/memory/network via `ps` and `lsof`

### Database Schema

Keep existing `events` table. Add:

```sql
CREATE TABLE activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  app TEXT,
  title TEXT,
  duration INTEGER,       -- seconds spent on this activity
  state INTEGER,          -- 1=active, 2=idle, 3=locked (from raw data "s" field)
  parsed_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_activities_date ON activities(date);
CREATE INDEX idx_activities_app ON activities(app);

CREATE TABLE scan_cache (
  key TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

`scan_cache` stores JSON blobs for: software list, peer infos, security policies, screen recordings list. Keyed by parser name (e.g. `"software"`, `"peers"`, `"security"`).

### API Endpoints

**Activity Log:**
- `GET /api/activities?date=&app=` — Query parsed activity records
- `GET /api/activities/dates` — List available dates
- `GET /api/activities/apps?date=` — List apps used on a date
- `GET /api/activities/stats?date=` — Activity stats for a date

**Screens & Files:**
- `GET /api/screens?date=` — List screen recordings for a date
- `GET /api/screens/:file` — Serve screenshot/video file
- `GET /api/screens/dates` — List dates with recordings
- `GET /api/events` — Existing file change events (keep as-is)
- `GET /api/image/:id` — Existing image serving (keep as-is)
- `GET /api/stats` — Existing stats (keep as-is)

**Asset/Security:**
- `GET /api/software` — Installed software list (from cache)
- `GET /api/peers` — Discovered network devices (from cache)
- `GET /api/security` — Security policies summary (from cache)
- `GET /api/resource` — Current GXTCM process resource usage

**Overview:**
- `GET /api/overview` — Aggregated dashboard data (today's stats, top apps, alerts)

## Frontend Design

### Tab Structure

| Tab | Sub-sidebar | Content |
|-----|------------|---------|
| **概览** | None | Full-width dashboard |
| **活动日志** | Date list + App filter | Hourly-grouped activity timeline |
| **资产/安全** | Sub-tabs: Software / Network / Security / Resource | Varies by sub-tab |
| **屏幕 & 文件** | Date list | Sub-tabs: Screen recordings / File changes |

### Tab 1: 概览 (Overview)

Full-width, no sidebar. Contains:

- **Status bar**: Green dot "监控中" + last update time
- **4 stat cards** (with colored left border):
  - Today's activity count (red)
  - Active duration today (green)
  - Screen captures today (blue)
  - Discovered devices (orange)
- **App usage bar chart** (left column): Horizontal bars per app, color-coded
- **Recent findings** (right column): Auto-extracted alerts (SSH connections, high memory, new devices, storage usage)

### Tab 2: 活动日志 (Activity Log)

**Left sidebar:**
- Date list (newest first, highlighted current, show record count)
- App filter (dynamic list from data, color dots)

**Main content:**
- Date header with time range + stats row (active/afk/lock minutes)
- Hourly section headers (09:00, 10:00, etc.)
- Each activity row: colored vertical bar (per app), window title, timestamp + app name + duration
- Duration badge on right for activities > 60s
- Sensitive keyword highlighting (ssh, password, etc.) with red accent + "敏感" badge

### Tab 3: 资产/安全 (Asset/Security)

**Sub-tab 1 — 已安装软件:**
- Search bar + category dropdown
- Table: icon placeholder, app name, version, category badge, install path
- Pagination

**Sub-tab 2 — 网络发现:**
- 3 stat cards: device count, network segment, active count
- Device list: green/gray dot (online/offline), IP, MAC address

**Sub-tab 3 — 安全策略:**
- Sections: weak password rules, whitelist paths, anti-ransomware status, URL classification rules
- Read-only display, formatted from parsed kvstore data

**Sub-tab 4 — 网络资源:**
- Live stats: GXTCM process CPU %, memory MB, open network connections
- Collected via `ps aux | grep gxtcm` and `lsof -p`

### Tab 4: 屏幕 & 文件 (Screen & Files)

**Sub-tab 1 — 截屏录像:**

Left sidebar: date list with recording count.

Main content:
- Timeline bar: all screenshots plotted on a time axis, color intensity = activity density, click to jump
- Screenshot grid: 4-column thumbnails, click opens lightbox, selected = red border
- Video list: play button + timestamp + file size, inline `<video>` player on click

**Sub-tab 2 — 文件变更:**
- Reuse existing card-based file change list
- Add sidebar date filter

## Data Parsing Strategy

Parsers run on two triggers:

1. **Startup scan**: Parse all available data files, populate SQLite cache
2. **Watcher events**: When chokidar detects changes in key files, re-parse affected data

Parsers are read-only — they never write to `/usr/local/.gxtcm`.

Key file mappings:
- Activity: `tcmuih/actinfo/*` → parse JSON, insert into `activities` table
- Software: `cache/software_info.json` → parse, store in `scan_cache`
- Peers: `kvstore/peer_infos` → parse, store in `scan_cache`
- Security: `kvstore/weak_passwords`, `app_url_classes`, etc. → parse, store in `scan_cache`
- Screens: `largefile/cacheableData/*/screen_record/*/` → scan directory, store listing in `scan_cache`
- Resource: live `ps`/`lsof` commands → no caching, always fresh

## File Structure

```
src/
  index.js          # Entry point (keep)
  db.js             # Database layer (extend)
  watcher.js        # File watcher (extend)
  server.js         # Express routes (rewrite)
  parsers/
    activity.js     # Activity log parser
    software.js     # Software inventory parser
    network.js      # Network peers parser
    security.js     # Security policies parser
    screen.js       # Screen recordings scanner
    resource.js     # Process resource collector
public/
  index.html        # SPA shell with tabs
  style.css         # Dark theme styles (rewrite)
  app.js            # Main JS: routing, rendering (rewrite)
  tabs/
    overview.js     # Overview tab
    activity.js     # Activity log tab
    asset.js        # Asset/security tab
    screen.js       # Screen & files tab
data/
  monitor.db        # SQLite database (extend)
```
