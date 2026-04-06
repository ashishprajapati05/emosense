import { pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const confessionsTable = pgTable("confessions", {
  id: text("id").primaryKey(),
  roomId: text("room_id").notNull(),
  sessionId: text("session_id").notNull(),
  text: text("text").notNull(),
  mood: text("mood").notNull(),
  avatar: text("avatar").notNull(),
  timestamp: timestamp("timestamp").defaultNow().notNull(),
  reactionsThumbsUp: integer("reactions_thumbs_up").default(0).notNull(),
  reactionsHeart: integer("reactions_heart").default(0).notNull(),
  reactionsCry: integer("reactions_cry").default(0).notNull(),
  reactionsLaugh: integer("reactions_laugh").default(0).notNull(),
});

export const insertConfessionSchema = createInsertSchema(confessionsTable).omit({ timestamp: true });
export type InsertConfession = z.infer<typeof insertConfessionSchema>;
export type Confession = typeof confessionsTable.$inferSelect;
