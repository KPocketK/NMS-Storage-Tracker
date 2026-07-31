# NMS Storage Tracker — PRD

## Goal
Mobile app (Android/Expo) to instantly look up in which storage container a No Man's Sky item should go, and to edit those container item lists.

## Stack
- Expo 54 (React Native) + expo-router (stack)
- FastAPI + MongoDB backend
- Portuguese UI, English item names

## Screens
1. **Home (`/`)** — Sticky glass search bar (English item names), nebula hero, 2-col grid of containers 0–9 with item counts.
2. **Container Detail (`/container/[id]`)** — Header with number & name, list of items, trash icon per row, FAB opening a bottom-sheet modal to add new items.

## Backend API (`/api`)
- `GET /containers` — list all containers
- `GET /containers/{number}` — single container
- `PUT /containers/{number}` — update name/items
- `POST /containers/{number}/items` — add item (idempotent via `$addToSet`)
- `DELETE /containers/{number}/items` — remove item (body `{item}`)
- `GET /search?q=` — case-insensitive substring search across all containers

## Seeding
On startup, if `containers` collection is empty, seeds 10 containers (0–9) from the provided spreadsheet.

## Design
Dark sci-fi HUD: obsidian `#0D1017`, NMS amber `#FF8C00`, holographic cyan `#00F3E7`, hairline borders, no gradients on dark surfaces.
