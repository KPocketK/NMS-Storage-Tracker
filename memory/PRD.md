# NMS Storage Tracker — PRD

## Goal
Mobile app (Android/Expo) to instantly look up in which storage container a No Man's Sky item should go, edit those container item lists, tag & filter items, share containers via QR/link, and back-up the whole inventory.

## Stack
- Expo 54 (React Native) + expo-router (stack)
- FastAPI + MongoDB backend
- `react-native-qrcode-svg` + `expo-clipboard` for share flow
- Portuguese UI, English item names

## Screens
1. **Home (`/`)**
   - Sticky glass search bar (English item names + tags)
   - Kebab menu → Settings
   - 2-col grid of containers 0–9 with item counts
   - **Long-press card → rename container** (bottom-sheet)
2. **Container Detail (`/container/[id]`)**
   - Header: number, name, share button
   - **Horizontal sticky tag-filter chip row** (`Todas` + unique tags)
   - Item list with tag chips per row, tag-edit and delete icons
   - Long-press item → edit tags bottom-sheet
   - FAB → add item (name + tags) bottom-sheet
   - **Share button** → QR code + `nms1:` copyable code
3. **Settings (`/settings`)**
   - **Importar contentor partilhado** (paste code + target 0-9, merge)
   - **Exportar inventário** (JSON preview + copy)
   - **Importar inventário** (paste JSON → upsert)

## Backend API (`/api`)
- `GET /containers`, `GET /containers/{n}`
- `PUT /containers/{n}` — rename (`{name}`)
- `POST /containers/{n}/items` — add `{item, tags?}` (idempotent by name lowercase)
- `PATCH /containers/{n}/items` — update tags of `{item, tags}`
- `DELETE /containers/{n}/items` — remove `{item}`
- `GET /search?q=` — searches name AND tags (case-insensitive); returns `tags`
- `GET /share/{n}` → `{data, container}` — base64 payload
- `POST /share/decode` → decode `nms1:` or raw b64
- `POST /share/import` → `{data, target_number, mode: merge|replace}`
- `GET /export` / `POST /import` — full JSON backup/restore (upsert by number)

## Data Model
```
Container { number, name, items: Item[] }
Item      { name, tags: string[] }
```
Legacy string items migrated to `{name, tags:[]}` on startup.

## Design
Dark sci-fi HUD: obsidian `#0D1017`, NMS amber `#FF8C00`, holographic cyan `#00F3E7`, hairline borders `#2A2E39`, no gradients on solid dark surfaces.
