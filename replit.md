# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Contains MoodMarket — Emotions as Economy, a real-time anonymous mood tracking web application.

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

## Application: MoodMarket

### Features
- **Room System**: Create rooms with 6-char alphanumeric codes (Office/College/Event types)
- **Anonymous Mood Submission**: 8 moods (Frustrated, Anxious, Burnt Out, Neutral, Focused, Excited, Happy, Inspired)
- **Mood Glow Effects**: Selected mood buttons glow in their assigned color
- **Real-time Socket.io**: Live dashboard updates, burnout alerts, active user counts
- **Burnout Alert System**: Fires "burnout_alert" Socket.io event when stressed ratio >= 40%
- **Positivity Score**: Color-coded (green/yellow/red) with smooth animation
- **Collective Vibe Card**: Group sentiment shown as High Energy / Mostly Positive / Mixed Signals / Low Energy / Stressed Out
- **30-min Cooldown**: Per-room cooldown stored in localStorage
- **QR Code**: Auto-generated for room join URLs
- **Confetti**: Triggers when positivity crosses 80%
- **Dark Theme**: #0a0a0f background, Syne + DM Mono fonts

### Pages
- `/` — Landing page
- `/create` — Create a room
- `/join` — Join with room code
- `/room/:id/submit` — Submit mood
- `/room/:id/dashboard` — Live dashboard

### Database Schema
- `rooms` table: roomId (PK), name, type, createdAt, isActive, isPaused
- `submissions` table: id (PK), roomId, mood, intensity, note, sessionId, timestamp

### localStorage Keys
- `mm_session_id` — anonymous session ID
- `mm_last_room` — last joined room code
- `mm_admin_[roomId]` — admin access token
- `mm_cooldown_[roomId]` — cooldown expiry timestamp
- `mm_confetti_[roomId]` — last confetti positivity score

### API Endpoints
- `POST /api/rooms/create`
- `GET /api/rooms/:roomId/validate`
- `POST /api/rooms/:roomId/submit`
- `GET /api/rooms/:roomId/stats`
- `GET /api/rooms/:roomId/feed`
- `WS /socket.io/` — Socket.io events: new_mood, burnout_alert, burnout_clear, active_users

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
