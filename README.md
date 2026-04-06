# emosense

# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains **emosense.ai** — a real-time anonymous mood tracking web application (formerly MoodMarket). Emotions as Economy: track group sentiment, trade moods, confess anonymously, and visualize the collective vibe.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5 + Socket.io
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite + TailwindCSS + Wouter + Framer Motion

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Application: emosense.ai

### DB Tables
- `rooms` — room metadata (roomId, name, type, isActive, isPaused)
- `submissions` — mood entries (id, roomId, sessionId, mood, intensity, note, timestamp)
- `trades` — emotion trades (id, roomId, sessionId, mood, action buy/sell, timestamp)
- `confessions` — anonymous confessions (id, roomId, sessionId, text, mood, avatar, timestamp, 4 reaction counts)

### API Endpoints
- `POST /api/rooms/create` — create room
- `GET /api/rooms/:roomId/validate` — validate room
- `POST /api/rooms/:roomId/submit` — submit mood
- `GET /api/rooms/:roomId/stats` — room stats (positivity, mood counts, burnout alert)
- `GET /api/rooms/:roomId/feed` — recent 10 submissions (24h)
- `GET /api/rooms/:roomId/heatmap` — 24-hour energy heatmap (hour, count, positivityScore)
- `GET /api/rooms/:roomId/trades` — trading summary (buys, sells, net per mood)
- `POST /api/rooms/:roomId/trade` — execute buy/sell trade
- `GET /api/rooms/:roomId/confessions` — list confessions (max 20, 24h TTL)
- `POST /api/rooms/:roomId/confessions` — post confession
- `POST /api/rooms/:roomId/confessions/:confessionId/react` — react to confession

### Socket.io Events
- `join_room` — join a room channel
- `new_mood` — emitted when a mood is submitted
- `burnout_alert` / `burnout_clear` — 40% burnout threshold alerts
- `new_trade` — emitted when a trade is executed
- `new_confession` — emitted when a confession is posted
- `active_users` — active user count per room

### Frontend Pages
- `/` — Home (emosense.ai landing, Create/Join buttons)
- `/create` — Create room
- `/join` — Join room
- `/quiz` — Mood quiz (5 questions, media recommendations)
- `/room/:roomId/submit` — Submit mood (streak tracker, cooldown)
- `/room/:roomId/dashboard` — Dashboard (weather, heatmap, stats, feed)
- `/room/:roomId/exchange` — Emotion exchange (buy/sell moods)
- `/room/:roomId/wall` — Confession wall (anonymous posts with reactions)

### Features
- Dual theme (dark/light) with toggle — stored in `mm_theme` localStorage
- Animated CSS background blobs (dark: purple/pink, light: lavender/rose)
- Glassmorphism cards (dark) / frosted cards (light)
- Bottom navigation bar (5 tabs: Home, Submit, Quiz, Exchange, Wall)
- Mood quiz with song & movie recommendations (YouTube thumbnails, modal player)
- Emotion trading exchange (buy/sell counts, market sentiment)
- Anonymous confession wall (auto-deletes after 24h, emoji reactions)
- Streak tracker (daily consecutive submissions, 7-day history, milestone messages)
- 24-hour energy heatmap (positivity-colored hour cells)
- Mood weather report (CSS-animated weather card on dashboard)
- Web Audio API sound effects (submit, burnout, confetti, trades)
- Real-time updates via Socket.io
- Confetti on mood submit
- QR code sharing
- Burnout alerts (>40% burnt-out/anxious/frustrated ratio)

### Key localStorage Keys
- `mm_theme` — "dark" | "light"
- `mm_session_id` — anonymous session UUID
- `mm_last_room` — last joined roomId
- `mm_cooldown_[roomId]` — submit cooldown timestamp
- `mm_trades_[roomId]` — {mood: "buy"|"sell"} traded moods
- `mm_reactions_[roomId]` — {confessionId: reaction} reacted confessions
- `mm_streak` — number
- `mm_last_date` — ISO date string
- `mm_streak_history` — boolean[7]
- `mm_sound` — boolean
- `mm_avatar_[sessionId]` — emoji avatar for confession wall
- `mm_confetti_[roomId]` — submitted flag

## Workspace Packages

- `artifacts/mood-market` — React+Vite frontend
- `artifacts/api-server` — Express+Socket.io backend (port from env)
- `lib/db` — Drizzle schema + client
- `lib/api-spec` — OpenAPI spec (source of truth)
- `lib/api-client-react` — Generated React Query hooks (via Orval)
- `lib/api-zod` — Generated Zod validators (via Orval)

## Port Configuration

- API server: `PORT` env var (default 8080 in dev)
- Frontend: `PORT` env var (Vite)
- Frontend proxies `/api` → API server via Vite config