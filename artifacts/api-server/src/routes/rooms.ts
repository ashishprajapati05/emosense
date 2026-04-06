import { Router, type IRouter } from "express";
import { randomBytes } from "crypto";
import { eq, desc, sql } from "drizzle-orm";
import { db, roomsTable, submissionsTable, tradesTable, confessionsTable } from "@workspace/db";
import { io, roomActiveUsers, roomBurnoutAlert } from "../app";
import {
  CreateRoomBody,
  ValidateRoomParams,
  SubmitMoodParams,
  SubmitMoodBody,
  GetRoomStatsParams,
  GetRoomFeedParams,
  GetRoomHeatmapParams,
  GetRoomTradesParams,
  ExecuteTradeParams,
  ExecuteTradeBody,
  GetConfessionsParams,
  PostConfessionParams,
  PostConfessionBody,
  ReactToConfessionParams,
  ReactToConfessionBody,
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
const BURNOUT_MOODS = new Set(["frustrated", "anxious", "burnt-out"]);
const TTL_HOURS = 24;
const ALL_MOODS = ["frustrated", "anxious", "burnt-out", "neutral", "focused", "excited", "happy", "inspired"];

function computeVibeLabel(positivityScore: number): { vibe: string; emoji: string } {
  if (positivityScore >= 0.7) return { vibe: "High Energy", emoji: "🔥" };
  if (positivityScore >= 0.5) return { vibe: "Mostly Positive", emoji: "⚡" };
  if (positivityScore >= 0.35) return { vibe: "Mixed Signals", emoji: "🌤" };
  if (positivityScore >= 0.2) return { vibe: "Low Energy", emoji: "🌧" };
  return { vibe: "Stressed Out", emoji: "🌩" };
}

function since24h(): Date {
  return new Date(Date.now() - TTL_HOURS * 60 * 60 * 1000);
}

// POST /api/rooms/create
router.post("/rooms/create", async (req, res): Promise<void> => {
  const parsed = CreateRoomBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { name, type } = parsed.data;

  let roomId = generateRoomId();
  for (let i = 0; i < 5; i++) {
    const existing = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
    if (existing.length === 0) break;
    roomId = generateRoomId();
  }

  const [room] = await db.insert(roomsTable).values({ roomId, name, type, isActive: true, isPaused: false }).returning();
  req.log.info({ roomId }, "Room created");
  res.status(201).json({ roomId: room.roomId, name: room.name, type: room.type, createdAt: room.createdAt.toISOString(), isActive: room.isActive, isPaused: room.isPaused });
});

// GET /api/rooms/:roomId/validate
router.get("/rooms/:roomId/validate", async (req, res): Promise<void> => {
  const params = ValidateRoomParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [room] = await db.select().from(roomsTable).where(eq(roomsTable.roomId, params.data.roomId)).limit(1);
  if (!room || !room.isActive) { res.status(404).json({ error: "Room not found" }); return; }
  res.json({ roomId: room.roomId, name: room.name, type: room.type, createdAt: room.createdAt.toISOString(), isActive: room.isActive, isPaused: room.isPaused });
});

// POST /api/rooms/:roomId/submit
router.post("/rooms/:roomId/submit", async (req, res): Promise<void> => {
  const params = SubmitMoodParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = SubmitMoodBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId, isActive: roomsTable.isActive }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room || !room.isActive) { res.status(404).json({ error: "Room not found" }); return; }

  const { mood, intensity, note, sessionId } = parsed.data;
  const id = randomBytes(16).toString("hex");

  const [submission] = await db.insert(submissionsTable).values({ id, roomId, mood, intensity, note: note ?? null, sessionId }).returning();

  const allSubs = await db.select({ mood: submissionsTable.mood }).from(submissionsTable).where(
    sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since24h()}`
  );

  const total = allSubs.length;
  const burnoutCount = allSubs.filter((s) => BURNOUT_MOODS.has(s.mood)).length;
  const positiveCount = allSubs.filter((s) => POSITIVE_MOODS.has(s.mood)).length;
  const burnoutRatio = total > 0 ? burnoutCount / total : 0;

  const currentAlert = roomBurnoutAlert.get(roomId) ?? false;
  if (burnoutRatio >= 0.4 && !currentAlert) {
    roomBurnoutAlert.set(roomId, true);
    io.to(roomId).emit("burnout_alert");
  } else if (burnoutRatio < 0.35 && currentAlert) {
    roomBurnoutAlert.set(roomId, false);
    io.to(roomId).emit("burnout_clear");
  }

  io.to(roomId).emit("new_mood", { mood: submission.mood, intensity: submission.intensity, timestamp: submission.timestamp.toISOString() });

  res.status(201).json({ id: submission.id, roomId: submission.roomId, mood: submission.mood, intensity: submission.intensity, note: submission.note, sessionId: submission.sessionId, timestamp: submission.timestamp.toISOString() });
});

// GET /api/rooms/:roomId/stats
router.get("/rooms/:roomId/stats", async (req, res): Promise<void> => {
  const params = GetRoomStatsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const allSubs = await db.select({ mood: submissionsTable.mood }).from(submissionsTable).where(
    sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since24h()}`
  );

  const total = allSubs.length;
  const moodCountMap = new Map<string, number>();
  for (const m of ALL_MOODS) moodCountMap.set(m, 0);
  for (const s of allSubs) moodCountMap.set(s.mood, (moodCountMap.get(s.mood) ?? 0) + 1);

  const moodCounts = ALL_MOODS.map((m) => {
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

  res.json({ roomId, totalSubmissions: total, positivityScore: Math.round(positivityScore * 100), collectiveVibe: vibe, vibeEmoji: emoji, moodCounts, burnoutRatio, burnoutAlert, activeUsers });
});

// GET /api/rooms/:roomId/feed
router.get("/rooms/:roomId/feed", async (req, res): Promise<void> => {
  const params = GetRoomFeedParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const submissions = await db.select().from(submissionsTable).where(
    sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since24h()}`
  ).orderBy(desc(submissionsTable.timestamp)).limit(10);

  res.json(submissions.map((s) => ({ id: s.id, roomId: s.roomId, mood: s.mood, intensity: s.intensity, note: s.note, sessionId: s.sessionId, timestamp: s.timestamp.toISOString() })));
});

// GET /api/rooms/:roomId/heatmap
router.get("/rooms/:roomId/heatmap", async (req, res): Promise<void> => {
  const params = GetRoomHeatmapParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const allSubs = await db.select({ mood: submissionsTable.mood, timestamp: submissionsTable.timestamp }).from(submissionsTable).where(
    sql`${submissionsTable.roomId} = ${roomId} AND ${submissionsTable.timestamp} >= ${since24h()}`
  );

  // Build 24-hour map
  const hourMap = new Map<number, { count: number; positive: number }>();
  for (let h = 0; h < 24; h++) hourMap.set(h, { count: 0, positive: 0 });

  for (const s of allSubs) {
    const hour = s.timestamp.getHours();
    const entry = hourMap.get(hour)!;
    entry.count++;
    if (POSITIVE_MOODS.has(s.mood)) entry.positive++;
  }

  const heatmap = Array.from(hourMap.entries()).map(([hour, data]) => ({
    hour,
    submissionCount: data.count,
    positivityScore: data.count > 0 ? Math.round((data.positive / data.count) * 100) : 0,
  }));

  res.json(heatmap);
});

// GET /api/rooms/:roomId/trades
router.get("/rooms/:roomId/trades", async (req, res): Promise<void> => {
  const params = GetRoomTradesParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const allTrades = await db.select({ mood: tradesTable.mood, action: tradesTable.action }).from(tradesTable).where(
    sql`${tradesTable.roomId} = ${roomId} AND ${tradesTable.timestamp} >= ${since24h()}`
  );

  const tradeMap = new Map<string, { buys: number; sells: number }>();
  for (const m of ALL_MOODS) tradeMap.set(m, { buys: 0, sells: 0 });
  for (const t of allTrades) {
    const entry = tradeMap.get(t.mood)!;
    if (t.action === "buy") entry.buys++;
    else entry.sells++;
  }

  const trades = ALL_MOODS.map((m) => {
    const { buys, sells } = tradeMap.get(m)!;
    return { mood: m, buys, sells, net: buys - sells };
  });

  const totalTrades = allTrades.length;
  const totalBuys = trades.reduce((s, t) => s + t.buys, 0);
  const totalSells = trades.reduce((s, t) => s + t.sells, 0);
  
  const mostBullish = trades.reduce((a, b) => a.buys > b.buys ? a : b, { mood: "", buys: 0, sells: 0, net: 0 });
  const mostBearish = trades.reduce((a, b) => a.sells > b.sells ? a : b, { mood: "", buys: 0, sells: 0, net: 0 });
  
  const marketSentiment = totalBuys > totalSells ? "Bullish" : totalSells > totalBuys ? "Bearish" : "Neutral";

  res.json({
    roomId,
    trades,
    mostBullish: mostBullish.buys > 0 ? mostBullish.mood : null,
    mostBearish: mostBearish.sells > 0 ? mostBearish.mood : null,
    totalTrades,
    marketSentiment,
  });
});

// POST /api/rooms/:roomId/trade
router.post("/rooms/:roomId/trade", async (req, res): Promise<void> => {
  const params = ExecuteTradeParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = ExecuteTradeBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { roomId } = params.data;
  const { mood, action, sessionId } = parsed.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const id = randomBytes(16).toString("hex");
  await db.insert(tradesTable).values({ id, roomId, sessionId, mood, action });

  // Emit trade event
  io.to(roomId).emit("new_trade", { mood, action });

  // Return updated summary
  const allTrades = await db.select({ mood: tradesTable.mood, action: tradesTable.action }).from(tradesTable).where(
    sql`${tradesTable.roomId} = ${roomId} AND ${tradesTable.timestamp} >= ${since24h()}`
  );

  const tradeMap = new Map<string, { buys: number; sells: number }>();
  for (const m of ALL_MOODS) tradeMap.set(m, { buys: 0, sells: 0 });
  for (const t of allTrades) {
    const entry = tradeMap.get(t.mood)!;
    if (t.action === "buy") entry.buys++;
    else entry.sells++;
  }

  const trades = ALL_MOODS.map((m) => {
    const { buys, sells } = tradeMap.get(m)!;
    return { mood: m, buys, sells, net: buys - sells };
  });

  const totalTrades = allTrades.length;
  const totalBuys = trades.reduce((s, t) => s + t.buys, 0);
  const totalSells = trades.reduce((s, t) => s + t.sells, 0);
  const mostBullish = trades.reduce((a, b) => a.buys > b.buys ? a : b, { mood: "", buys: 0, sells: 0, net: 0 });
  const mostBearish = trades.reduce((a, b) => a.sells > b.sells ? a : b, { mood: "", buys: 0, sells: 0, net: 0 });
  const marketSentiment = totalBuys > totalSells ? "Bullish" : totalSells > totalBuys ? "Bearish" : "Neutral";

  res.status(201).json({
    roomId,
    trades,
    mostBullish: mostBullish.buys > 0 ? mostBullish.mood : null,
    mostBearish: mostBearish.sells > 0 ? mostBearish.mood : null,
    totalTrades,
    marketSentiment,
  });
});

// GET /api/rooms/:roomId/confessions
router.get("/rooms/:roomId/confessions", async (req, res): Promise<void> => {
  const params = GetConfessionsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const { roomId } = params.data;

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const confessions = await db.select().from(confessionsTable).where(
    sql`${confessionsTable.roomId} = ${roomId} AND ${confessionsTable.timestamp} >= ${since24h()}`
  ).orderBy(desc(confessionsTable.timestamp)).limit(20);

  res.json(confessions.map((c) => ({
    id: c.id, roomId: c.roomId, sessionId: c.sessionId, text: c.text,
    mood: c.mood, avatar: c.avatar, timestamp: c.timestamp.toISOString(),
    reactions: { thumbsUp: c.reactionsThumbsUp, heart: c.reactionsHeart, cry: c.reactionsCry, laugh: c.reactionsLaugh },
  })));
});

// POST /api/rooms/:roomId/confessions
router.post("/rooms/:roomId/confessions", async (req, res): Promise<void> => {
  const params = PostConfessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = PostConfessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }
  const { roomId } = params.data;
  const { text, mood, sessionId, avatar } = parsed.data;

  if (text.length > 120) { res.status(400).json({ error: "Text too long (max 120 chars)" }); return; }

  const [room] = await db.select({ roomId: roomsTable.roomId }).from(roomsTable).where(eq(roomsTable.roomId, roomId)).limit(1);
  if (!room) { res.status(404).json({ error: "Room not found" }); return; }

  const id = randomBytes(16).toString("hex");
  const [confession] = await db.insert(confessionsTable).values({
    id, roomId, sessionId, text, mood, avatar,
    reactionsThumbsUp: 0, reactionsHeart: 0, reactionsCry: 0, reactionsLaugh: 0,
  }).returning();

  const result = {
    id: confession.id, roomId: confession.roomId, sessionId: confession.sessionId,
    text: confession.text, mood: confession.mood, avatar: confession.avatar,
    timestamp: confession.timestamp.toISOString(),
    reactions: { thumbsUp: 0, heart: 0, cry: 0, laugh: 0 },
  };

  io.to(roomId).emit("new_confession", result);
  res.status(201).json(result);
});

// POST /api/rooms/:roomId/confessions/:confessionId/react
router.post("/rooms/:roomId/confessions/:confessionId/react", async (req, res): Promise<void> => {
  const params = ReactToConfessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const parsed = ReactToConfessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const { confessionId } = params.data;
  const { reaction } = parsed.data;

  const colMap: Record<string, "reactionsThumbsUp" | "reactionsHeart" | "reactionsCry" | "reactionsLaugh"> = {
    thumbsUp: "reactionsThumbsUp",
    heart: "reactionsHeart",
    cry: "reactionsCry",
    laugh: "reactionsLaugh",
  };

  const col = colMap[reaction];
  if (!col) { res.status(400).json({ error: "Invalid reaction" }); return; }

  const [confession] = await db.select().from(confessionsTable).where(eq(confessionsTable.id, confessionId)).limit(1);
  if (!confession) { res.status(404).json({ error: "Confession not found" }); return; }

  await db.update(confessionsTable).set({ [col]: confession[col] + 1 }).where(eq(confessionsTable.id, confessionId));

  const [updated] = await db.select().from(confessionsTable).where(eq(confessionsTable.id, confessionId)).limit(1);

  res.json({
    id: updated.id, roomId: updated.roomId, sessionId: updated.sessionId,
    text: updated.text, mood: updated.mood, avatar: updated.avatar,
    timestamp: updated.timestamp.toISOString(),
    reactions: { thumbsUp: updated.reactionsThumbsUp, heart: updated.reactionsHeart, cry: updated.reactionsCry, laugh: updated.reactionsLaugh },
  });
});

export default router;
