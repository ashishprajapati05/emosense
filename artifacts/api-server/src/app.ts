import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
export const httpServer = createServer(app);

export const io = new SocketServer(httpServer, {
  path: "/socket.io/",
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

// Track active users per room
export const roomActiveUsers = new Map<string, Set<string>>();
// Track current burnout alert state per room
export const roomBurnoutAlert = new Map<string, boolean>();

io.on("connection", (socket) => {
  logger.info({ socketId: socket.id }, "Socket connected");

  socket.on("join_room", (roomId: string) => {
    socket.join(roomId);
    if (!roomActiveUsers.has(roomId)) {
      roomActiveUsers.set(roomId, new Set());
    }
    roomActiveUsers.get(roomId)!.add(socket.id);

    // Emit current active user count
    io.to(roomId).emit("active_users", roomActiveUsers.get(roomId)!.size);

    // If burnout alert is active, emit to new joiner
    if (roomBurnoutAlert.get(roomId)) {
      socket.emit("burnout_alert");
    }

    logger.info({ socketId: socket.id, roomId }, "Socket joined room");
  });

  socket.on("disconnecting", () => {
    for (const room of socket.rooms) {
      if (room !== socket.id && roomActiveUsers.has(room)) {
        roomActiveUsers.get(room)!.delete(socket.id);
        io.to(room).emit("active_users", roomActiveUsers.get(room)!.size);
      }
    }
  });

  socket.on("disconnect", () => {
    logger.info({ socketId: socket.id }, "Socket disconnected");
  });
});

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
