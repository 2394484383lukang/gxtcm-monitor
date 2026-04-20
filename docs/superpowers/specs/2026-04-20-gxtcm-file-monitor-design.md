# gxtcm File Monitor Design

## Overview

A local file change monitoring tool for `/usr/local/.gxtcm/`. Records all file changes to SQLite and provides a card-based web UI with image preview for historical playback and time-based filtering.

## Tech Stack

- **Runtime**: Node.js
- **Web Framework**: Express
- **File Watcher**: chokidar
- **Database**: SQLite (better-sqlite3)
- **Frontend**: Vanilla HTML/CSS/JS (dark theme, single page app)

## Architecture

Single-process: one Node.js process runs both file monitoring and web server.

```
chokidar watcher → detect changes → compute hash → SQLite insert
                                                      ↓
Express API ← read events ← SQLite  ← frontend fetches via API
```

## Project Structure

```
~/TestCode/gxtcm-monitor/
├── package.json
├── src/
│   ├── index.js          # Entry: start watcher + web server
│   ├── watcher.js         # chokidar file monitoring, write to SQLite
│   ├── db.js              # SQLite operations (schema, queries, inserts)
│   └── server.js          # Express routes and API
├── public/
│   ├── index.html         # SPA (card flow + image gallery)
│   ├── style.css          # Dark theme styles
│   └── app.js             # Frontend: load records, filter, image lightbox
└── data/
    └── monitor.db         # SQLite database (auto-created)
```

## Data Model

### `events` table

| Column       | Type      | Description                                      |
|-------------|-----------|--------------------------------------------------|
| id          | INTEGER PK| Auto-increment ID                                |
| timestamp   | TEXT      | ISO 8601 timestamp                               |
| event_type  | TEXT      | `add`, `change`, `unlink`, `addDir`, `unlinkDir` |
| file_path   | TEXT      | Full file path under `/usr/local/.gxtcm/`        |
| file_size   | INTEGER   | File size in bytes (null for deletions)          |
| file_ext    | TEXT      | File extension (e.g. `.json`, `.png`)            |
| is_image    | BOOLEAN   | Whether file is an image type                    |
| content_hash| TEXT      | MD5 hash of file content (dedup actual changes)  |

### Image types

`.png`, `.jpg`, `.jpeg`, `.gif`, `.bmp`, `.icns`

## Core Flow

1. On startup, chokidar recursively watches `/usr/local/.gxtcm/`
2. On file change: compute MD5 hash of content, compare with last recorded hash for this path; only insert a new event if content actually changed (prevents duplicate records from touch/no-op saves)
3. Mark `is_image=true` for image file extensions
4. Frontend queries API with pagination, supports filtering by:
   - Time range (date picker)
   - Event type (add/change/unlink)
   - File name search (substring match)
5. Images served via dedicated API route reading from disk; displayed as thumbnails in cards, with lightbox for full-size view on click

## API Endpoints

| Method | Path              | Description                    |
|--------|-------------------|--------------------------------|
| GET    | `/api/events`     | List events with filters & pagination |
| GET    | `/api/image/:id`  | Serve image file by event ID   |
| GET    | `/api/stats`      | Summary stats (total events, by type, by date) |
| GET    | `/`               | Serve SPA                      |

### GET /api/events query params

- `page` (default 1)
- `limit` (default 50)
- `type` — event_type filter
- `search` — file name substring
- `dateFrom` — ISO date string
- `dateTo` — ISO date string

## Frontend

### Layout

Card-based grid layout with dark theme:

- **Header bar**: Search input + date range picker + event type filter buttons
- **Main area**: Card grid (3 columns, responsive)
- **Card content**:
  - Event type icon + color (green=add, blue=change, red=delete)
  - File path (relative to watched directory)
  - Timestamp
  - File size
  - For image files: inline thumbnail preview
- **Card click**:
  - Image files: open lightbox with full-size image
  - Other files: show detail panel with path, size, hash, timestamps

### Image display

- Thumbnails rendered directly in cards via `/api/image/:id`
- Click opens a lightbox overlay with full-size image, click outside or press Esc to close

## Configuration

- Watch path: `/usr/local/.gxtcm/` (hardcoded, can be changed via env var `WATCH_PATH`)
- Port: 3000 (env var `PORT`)
- DB path: `./data/monitor.db` (env var `DB_PATH`)
