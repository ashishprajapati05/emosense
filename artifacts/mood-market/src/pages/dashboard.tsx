import { useEffect, useState, useRef } from "react";
import { useParams, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { io, Socket } from "socket.io-client";
import QRCode from "qrcode";
import confetti from "canvas-confetti";
import { motion, AnimatePresence } from "framer-motion";
import { 
  useGetRoomStats, 
  useGetRoomFeed, 
  getGetRoomStatsQueryKey, 
  getGetRoomFeedQueryKey,
  useValidateRoom
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Users, Activity, QrCode } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const MOOD_COLORS: Record<string, string> = {
  "frustrated": "#ef4444",
  "anxious": "#f97316",
  "burnt-out": "#6366f1",
  "neutral": "#6b7280",
  "focused": "#06b6d4",
  "excited": "#10b981",
  "happy": "#f59e0b",
  "inspired": "#ec4899",
};

const MOOD_EMOJIS: Record<string, string> = {
  "frustrated": "😤",
  "anxious": "😰",
  "burnt-out": "🥴",
  "neutral": "😐",
  "focused": "🎯",
  "excited": "🚀",
  "happy": "😄",
  "inspired": "✨",
};

export default function Dashboard() {
  const { roomId } = useParams<{ roomId: string }>();
  const queryClient = useQueryClient();
  const [socketConnected, setSocketConnected] = useState(false);
  const [qrCodeUrl, setQrCodeUrl] = useState("");
  const socketRef = useRef<Socket | null>(null);

  const { data: room } = useValidateRoom(roomId || "", {
    query: { enabled: !!roomId, retry: false }
  });

  const { data: stats, isLoading: statsLoading } = useGetRoomStats(roomId || "", {
    query: { enabled: !!roomId, queryKey: getGetRoomStatsQueryKey(roomId || "") }
  });

  const { data: feed, isLoading: feedLoading } = useGetRoomFeed(roomId || "", {
    query: { enabled: !!roomId, queryKey: getGetRoomFeedQueryKey(roomId || "") }
  });

  useEffect(() => {
    if (!roomId) return;

    const joinUrl = `${window.location.origin}${import.meta.env.BASE_URL}room/${roomId}/submit`;
    QRCode.toDataURL(joinUrl, { color: { dark: "#e8e8f0", light: "#0a0a0f" }, margin: 2 }).then(setQrCodeUrl);

    const socket = io({ path: "/socket.io/" });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("join_room", roomId);
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    socket.on("new_mood", () => {
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
      queryClient.invalidateQueries({ queryKey: getGetRoomFeedQueryKey(roomId) });
    });

    socket.on("burnout_alert", () => {
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
    });

    socket.on("burnout_clear", () => {
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
    });

    return () => {
      socket.disconnect();
    };
  }, [roomId, queryClient]);

  // Confetti logic
  useEffect(() => {
    if (!roomId || !stats) return;
    
    if (stats.positivityScore >= 80) {
      const lastConfetti = localStorage.getItem(`mm_confetti_${roomId}`);
      if (lastConfetti !== "true") {
        const duration = 3000;
        const end = Date.now() + duration;

        const frame = () => {
          confetti({
            particleCount: 5,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors: ['#7c3aed', '#ec4899', '#10b981']
          });
          confetti({
            particleCount: 5,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors: ['#7c3aed', '#ec4899', '#10b981']
          });

          if (Date.now() < end) {
            requestAnimationFrame(frame);
          }
        };
        frame();
        localStorage.setItem(`mm_confetti_${roomId}`, "true");
      }
    } else {
      localStorage.removeItem(`mm_confetti_${roomId}`);
    }
  }, [roomId, stats?.positivityScore]);

  const scoreColor = stats 
    ? stats.positivityScore >= 60 
      ? "text-emerald-500" 
      : stats.positivityScore >= 40 
        ? "text-yellow-500" 
        : "text-red-500"
    : "text-foreground";

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <AnimatePresence>
        {stats?.burnoutAlert && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-destructive/20 border-b border-destructive/50 text-destructive-foreground px-4 py-3 mb-6 flex items-center justify-center gap-2 overflow-hidden"
            data-testid="banner-burnout"
          >
            <AlertCircle className="w-5 h-5 text-destructive" />
            <span className="font-mono font-bold text-destructive">High stress detected. Consider taking a break.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="max-w-6xl mx-auto space-y-6">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-3xl font-sans font-bold flex items-center gap-3" data-testid="text-room-name">
              {room?.name || <Skeleton className="h-8 w-48" />}
            </h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Market ID: <span className="text-primary font-bold">{roomId}</span></p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider px-3 py-1.5 bg-card border border-border rounded-full" data-testid="badge-live">
              <div className={`w-2 h-2 rounded-full ${socketConnected ? "bg-emerald-500 animate-pulse" : "bg-yellow-500"}`} />
              {socketConnected ? "LIVE" : "Reconnecting..."}
            </div>
            
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 font-mono" data-testid="btn-qr-dialog">
                  <QrCode className="w-4 h-4" /> QR Code
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md bg-card border-border">
                <DialogHeader>
                  <DialogTitle className="text-center font-sans text-2xl">Join Market</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col items-center space-y-4 py-6">
                  {qrCodeUrl && <img src={qrCodeUrl} alt="QR Code" className="w-64 h-64 rounded-xl" />}
                  <p className="font-mono text-xl tracking-widest font-bold text-primary">{roomId}</p>
                </div>
              </DialogContent>
            </Dialog>

            <Link href={`/room/${roomId}/submit`}>
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-white font-mono font-bold" data-testid="link-submit">
                Submit Mood
              </Button>
            </Link>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Vibe Card */}
          <Card className="md:col-span-2 bg-card border-border overflow-hidden relative group">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent pointer-events-none" />
            <CardHeader>
              <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground">Collective Vibe</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col md:flex-row items-center justify-between gap-8 pt-4">
              <div className="text-center md:text-left">
                {statsLoading ? (
                  <Skeleton className="h-16 w-32 mb-2" />
                ) : (
                  <div className="flex items-center gap-4 justify-center md:justify-start">
                    <span className="text-6xl">{stats?.vibeEmoji || "〰️"}</span>
                    <h2 className="text-4xl md:text-5xl font-bold font-sans" data-testid="text-collective-vibe">
                      {stats?.collectiveVibe || "No Data"}
                    </h2>
                  </div>
                )}
              </div>
              <div className="text-center bg-background/50 border border-border p-6 rounded-2xl min-w-[200px]">
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-2">Positivity Score</p>
                {statsLoading ? (
                  <Skeleton className="h-12 w-24 mx-auto" />
                ) : (
                  <motion.div 
                    key={stats?.positivityScore}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`text-5xl font-mono font-bold ${scoreColor}`}
                    data-testid="text-positivity-score"
                  >
                    {stats?.positivityScore ?? 0}%
                  </motion.div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Stats Row Cards */}
          <div className="space-y-6">
            <Card className="bg-card border-border">
              <CardContent className="p-6 flex items-center justify-between">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">Active Users</p>
                  <p className="text-3xl font-sans font-bold" data-testid="text-active-users">{stats?.activeUsers ?? 0}</p>
                </div>
                <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
              </CardContent>
            </Card>
            <Card className="bg-card border-border">
              <CardContent className="p-6 flex items-center justify-between">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-1">Total Vol</p>
                  <p className="text-3xl font-sans font-bold" data-testid="text-total-submissions">{stats?.totalSubmissions ?? 0}</p>
                </div>
                <div className="w-12 h-12 bg-secondary/10 rounded-full flex items-center justify-center">
                  <Activity className="w-6 h-6 text-secondary" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Distribution Bars */}
          <Card className="md:col-span-2 bg-card border-border">
            <CardHeader>
              <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground">Market Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              {statsLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
              ) : stats?.moodCounts && stats.moodCounts.length > 0 ? (
                stats.moodCounts.map((mc) => (
                  <div key={mc.mood} className="space-y-1" data-testid={`dist-${mc.mood}`}>
                    <div className="flex justify-between font-mono text-sm">
                      <span className="flex items-center gap-2">
                        {MOOD_EMOJIS[mc.mood]} <span className="capitalize">{mc.mood.replace('-', ' ')}</span>
                      </span>
                      <span className="text-muted-foreground">{mc.percentage}% ({mc.count})</span>
                    </div>
                    <div className="h-2 w-full bg-background rounded-full overflow-hidden">
                      <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${mc.percentage}%` }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className="h-full"
                        style={{ backgroundColor: MOOD_COLORS[mc.mood] }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground font-mono text-sm">No moods traded yet.</div>
              )}
            </CardContent>
          </Card>

          {/* Live Feed */}
          <Card className="bg-card border-border h-[400px] flex flex-col">
            <CardHeader className="pb-4 border-b border-border/50">
              <CardTitle className="font-mono text-sm uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                <span>Live Feed</span>
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-0">
              {feedLoading ? (
                <div className="p-4 space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : feed && feed.length > 0 ? (
                <div className="divide-y divide-border/50">
                  <AnimatePresence initial={false}>
                    {feed.map((sub) => (
                      <motion.div 
                        key={sub.id}
                        initial={{ opacity: 0, x: -20, backgroundColor: "var(--color-primary-foreground)" }}
                        animate={{ opacity: 1, x: 0, backgroundColor: "transparent" }}
                        className="p-4 space-y-2"
                        data-testid={`feed-item-${sub.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{MOOD_EMOJIS[sub.mood]}</span>
                            <span className="font-mono font-bold text-sm" style={{ color: MOOD_COLORS[sub.mood] }}>
                              {sub.mood.toUpperCase()}
                            </span>
                          </div>
                          <span className="font-mono text-xs text-muted-foreground">
                            {new Date(sub.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-background rounded-full overflow-hidden">
                            <div 
                              className="h-full opacity-50" 
                              style={{ width: `${(sub.intensity / 10) * 100}%`, backgroundColor: MOOD_COLORS[sub.mood] }} 
                            />
                          </div>
                          <span className="font-mono text-xs text-muted-foreground w-8 text-right">
                            {sub.intensity}/10
                          </span>
                        </div>
                        {sub.note && (
                          <p className="font-mono text-sm text-foreground/80 pt-1 break-words">"{sub.note}"</p>
                        )}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground font-mono text-sm">
                  Waiting for trades...
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
