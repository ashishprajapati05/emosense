import { Router, type IRouter } from "express";
import { randomBytes } from "crypto";
import { eq, gte, desc, count, sql } from "drizzle-orm";
import { db, roomsTable, submissionsTable } from "@workspace/db";
import { io, roomActiveUsers, roomBurnoutAlert } from "../app";
import {
  CreateRoomBody,
  ValidateRoomParams,
  SubmitMoodParams,
  SubmitMoodBody,
  GetRoomStatsParams,
  GetRoomFeedParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

function generateRoomId(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) {
    result += chars[bytes[i] % chars.length];
  }
  return result;
}

const POSITIVE_MOODS = new Set(["excited", "happy", "focused", "inspired"]);
const NEGATIVE_MOODS = new Set(["frustrated", "anxious", "burnt-out", "neutral"]);
const BURNOUT_MOODS = new Set(["frustrated", "anxious", "burnt-out"]);
const TTL_HOURS = 24;

function computeVibeLabel(positivityScore: number): { vibe: string; emoji: string } {
  if (positivityScore >= 0.7) return { vibe: "High Energy", emoji: "🔥" };
  if (positivityScore >= 0.5) return { vibe: "Mostly Positive", emoji: "⚡" };
  if (positivityScore >= 0.35) return { vibe: "Mixed Signals", emoji: "🌤" };
  if (positivityScore >= 0.2) return { vibe: "Low Energy", emoji: "🌧" };
  return { vibe: "Stressed Out", emoji: "🌩" };
}

// POST /api/rooms/create
router.post("/rooms/create", async (req, res): Promise<void> => {
  const parsed = CreateRoomBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, type } = parsed.data;

  // Generate unique 6-char room ID
  let roomId = generateRoomId();
  let attempts = 0;
  while (attempts < 5) {
    const existing = await db
      .select({ roomId: roomsTable.roomId })
      .from(roomsTable)
      .where(eq(roomsTable.roomId, roomId))
      .limit(1);
    if (existing.length === 0) break;
    roomId = generateRoomId();
    attempts++;
  }

  const [room] = await db
    .insert(roomsTable)
    .values({ roomId, name, type, isActive: true, isPaused: false })
    .returning();

  req.log.info({ roomId }, "Room created");
  res.status(201).json({
    roomId: room.roomId,
    name: room.name,
    type: room.type,
    createdAt: room.createdAt.toISOString(),
    isActive: room.isActive,
    isPaused: room.isPaused,
  });
});

// GET /api/rooms/:roomId/validate
router.get("/rooms/:roomId/validate", async (req, res): Promise<void> => {
  const params = ValidateRoomParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [room] = await db
    .select()
    .from(roomsTable)
    .where(eq(roomsTable.roomId, params.data.roomId))
    .limit(1);

  if (!room || !room.isActive) {
    res.status(404).json({ error: "Room not found or expired" });
    return;
  }

  res.json({
    roomId: room.roomId,
    name: room.name,
    type: room.type,
    createdAt: room.createdAt.toISOString(),
    isActive: room.isActive,
    isPaused: room.isPaused,
  });
});

// POST /api/rooms/:roomId/submit
router.post("/rooms/:roomId/submit", async (req, res): Promise<void> => {
  const params = SubmitMoodParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = SubmitMoodBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { roomId } = params.data;

  // Verify room exists
  const [room] = await db
    .select({ roomId: roomsTable.roomId, isActive: roomsTable.isActive })
    .from(roomsTable)
    .where(eq(roomsTable.roomId, roomId))
    .limit(1);

  if (!room || !room.isActive) {
    res.status(404).json({ error: "Room not found or expired" });
    return;
  }

  const { mood, intensity, note, sessionId } = parsed.data;
  const id = randomBytes(16).toString("hex");

  const [submission] = await db
    .insert(submissionsTable)
    .values({
      id,
      roomId,
      mood,
      intensity,
      note: note ?? null,
      sessionId,
    })
    .returning();

  // Get stats for burnout calculation
  const since = new Date(Date.now() - TTL_HOURS * 60 * 60 * 1000);
  const allSubs = await db
    .select({ mood: submissionsTable.mood })
    .from(submissionsTable)
    .where(
      sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since}`
    );

  const total = allSubs.length;
  const burnoutCount = allSubs.filter((s) => BURNOUT_MOODS.has(s.mood)).length;
  const burnoutRatio = total > 0 ? burnoutCount / total : 0;
  const positiveCount = allSubs.filter((s) => POSITIVE_MOODS.has(s.mood)).length;
  const positivityScore = total > 0 ? positiveCount / total : 0;

  // Burnout alert logic
  const currentAlert = roomBurnoutAlert.get(roomId) ?? false;
  if (burnoutRatio >= 0.4 && !currentAlert) {
    roomBurnoutAlert.set(roomId, true);
    io.to(roomId).emit("burnout_alert");
  } else if (burnoutRatio < 0.35 && currentAlert) {
    roomBurnoutAlert.set(roomId, false);
    io.to(roomId).emit("burnout_clear");
  }

  // Emit new mood to all clients in room
  io.to(roomId).emit("new_mood", {
    mood: submission.mood,
    intensity: submission.intensity,
    timestamp: submission.timestamp.toISOString(),
  });

  req.log.info({ roomId, mood }, "Mood submitted");
  res.status(201).json({
    id: submission.id,
    roomId: submission.roomId,
    mood: submission.mood,
    intensity: submission.intensity,
    note: submission.note,
    sessionId: submission.sessionId,
    timestamp: submission.timestamp.toISOString(),
  });
});

// GET /api/rooms/:roomId/stats
router.get("/rooms/:roomId/stats", async (req, res): Promise<void> => {
  const params = GetRoomStatsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { roomId } = params.data;

  const [room] = await db
    .select({ roomId: roomsTable.roomId })
    .from(roomsTable)
    .where(eq(roomsTable.roomId, roomId))
    .limit(1);

  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const since = new Date(Date.now() - TTL_HOURS * 60 * 60 * 1000);

  const allSubs = await db
    .select({ mood: submissionsTable.mood })
    .from(submissionsTable)
    .where(
      sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since}`
    );

  const total = allSubs.length;

  // Count by mood
  const moodCountMap = new Map<string, number>();
  const allMoods = ["frustrated", "anxious", "burnt-out", "neutral", "focused", "excited", "happy", "inspired"];
  for (const m of allMoods) moodCountMap.set(m, 0);
  for (const s of allSubs) {
    moodCountMap.set(s.mood, (moodCountMap.get(s.mood) ?? 0) + 1);
  }

  const moodCounts = allMoods.map((m) => {
    const c = moodCountMap.get(m) ?? 0;
    return { mood: m, count: c, percentage: total > 0 ? (c / total) * 100 : 0 };
  });

  const positiveCount = allSubs.filter((s) => POSITIVE_MOODS.has(s.mood)).length;
  const burnoutCount = allSubs.filter((s) => BURNOUT_MOODS.has(s.mood)).length;
  const positivityScore = total > 0 ? positiveCount / total : 0;
  const burnoutRatio = total > 0 ? burnoutCount / total : 0;

  const { vibe, emoji } = computeVibeLabel(positivityScore);
  const burnoutAlert = roomBurnoutAlert.get(roomId) ?? false;
  const activeUsers = roomActiveUsers.get(roomId)?.size ?? 0;

  res.json({
    roomId,
    totalSubmissions: total,
    positivityScore: Math.round(positivityScore * 100),
    collectiveVibe: vibe,
    vibeEmoji: emoji,
    moodCounts,
    burnoutRatio,
    burnoutAlert,
    activeUsers,
  });
});

// GET /api/rooms/:roomId/feed
router.get("/rooms/:roomId/feed", async (req, res): Promise<void> => {
  const params = GetRoomFeedParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const { roomId } = params.data;

  const [room] = await db
    .select({ roomId: roomsTable.roomId })
    .from(roomsTable)
    .where(eq(roomsTable.roomId, roomId))
    .limit(1);

  if (!room) {
    res.status(404).json({ error: "Room not found" });
    return;
  }

  const since = new Date(Date.now() - TTL_HOURS * 60 * 60 * 1000);

  const submissions = await db
    .select()
    .from(submissionsTable)
    .where(
      sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since}`
    )
    .orderBy(desc(submissionsTable.timestamp))
    .limit(10);

  res.json(
    submissions.map((s) => ({
      id: s.id,
      roomId: s.roomId,
      mood: s.mood,
      intensity: s.intensity,
      note: s.note,
      sessionId: s.sessionId,
      timestamp: s.timestamp.toISOString(),
    }))
  );
});

export default router;
