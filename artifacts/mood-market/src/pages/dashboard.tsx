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
  useGetRoomHeatmap,
  getGetRoomStatsQueryKey, 
  getGetRoomFeedQueryKey,
  getGetRoomHeatmapQueryKey,
  useValidateRoom
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, Users, Activity, QrCode } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { WeatherCard } from "@/components/weather-card";
import { useSound } from "@/hooks/use-sound";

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
  const { playSound } = useSound();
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

  const { data: heatmap, isLoading: heatmapLoading } = useGetRoomHeatmap(roomId || "", {
    query: { enabled: !!roomId, queryKey: getGetRoomHeatmapQueryKey(roomId || "") }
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
      playSound("feed");
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
      queryClient.invalidateQueries({ queryKey: getGetRoomFeedQueryKey(roomId) });
      queryClient.invalidateQueries({ queryKey: getGetRoomHeatmapQueryKey(roomId) });
    });

    socket.on("burnout_alert", () => {
      playSound("alert");
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
    });

    socket.on("burnout_clear", () => {
      queryClient.invalidateQueries({ queryKey: getGetRoomStatsQueryKey(roomId) });
    });

    return () => {
      socket.disconnect();
    };
  }, [roomId, queryClient, playSound]);

  // Confetti logic
  useEffect(() => {
    if (!roomId || !stats) return;
    
    if (stats.positivityScore >= 80) {
      const lastConfetti = localStorage.getItem(`mm_confetti_${roomId}`);
      if (lastConfetti !== "true") {
        playSound("confetti");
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
  }, [roomId, stats?.positivityScore, playSound]);

  const scoreColor = stats 
    ? stats.positivityScore >= 70 
      ? "text-[#10b981]" 
      : stats.positivityScore >= 40 
        ? "text-[#f59e0b]" 
        : "text-[#ef4444]"
    : "text-foreground";

  const getHeatmapColor = (score: number, count: number) => {
    if (count === 0) return "var(--color-muted)";
    if (score >= 70) return "#10b981";
    if (score >= 50) return "#06b6d4";
    if (score >= 35) return "#f59e0b";
    if (score >= 20) return "#f97316";
    return "#ef4444";
  };

  const getHeatmapOpacity = (count: number) => {
    if (count === 0) return 0.2;
    if (count <= 3) return 0.5;
    return 1.0;
  };

  const currentHour = new Date().getHours();

  return (
    <div className="min-h-[100dvh] bg-background p-4 md:p-8 pb-24 relative">
      <AnimatePresence>
        {stats?.burnoutAlert && (
          <motion.div
            initial={{ height: 0, opacity: 0, y: -20 }}
            animate={{ height: "auto", opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0, y: -20 }}
            className="bg-destructive/20 border border-destructive shadow-[0_0_15px_rgba(239,68,68,0.5)] text-destructive-foreground px-4 py-3 mb-6 flex items-center justify-center gap-2 overflow-hidden rounded-xl mx-auto max-w-6xl z-10 relative"
            data-testid="banner-burnout"
            style={{ animation: "shake 0.5s ease-in-out" }}
          >
            <AlertCircle className="w-5 h-5 text-destructive animate-pulse" />
            <span className="font-mono font-bold text-destructive uppercase tracking-wider">High stress detected. Consider taking a break.</span>
          </motion.div>
        )}
      </AnimatePresence>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
          20%, 40%, 60%, 80% { transform: translateX(5px); }
        }
      `}} />

      <div className="max-w-6xl mx-auto space-y-6 z-10 relative">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-3xl font-sans font-bold flex items-center gap-3" data-testid="text-room-name">
              {room?.name || <Skeleton className="h-8 w-48" />}
            </h1>
            <p className="text-muted-foreground font-mono text-sm mt-1">Market ID: <span className="text-primary font-bold px-2 py-0.5 bg-primary/10 rounded-md inline-block ml-1 border border-primary/20">{roomId}</span></p>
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
          {/* Weather Card replacing Main Vibe Card */}
          <div className="md:col-span-2 flex flex-col gap-6">
            <WeatherCard positivityScore={stats?.positivityScore} isLoading={statsLoading} />
            
            {/* Heatmap */}
            <Card className="glass-card border-border">
              <CardHeader>
                <CardTitle className="section-label">⚡ 24-Hour Energy Map</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 pt-4">
                {heatmapLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between items-end gap-1 overflow-x-auto pb-2 scrollbar-hide">
                      {Array.from({ length: 24 }).map((_, i) => {
                        const hData = heatmap?.find(h => h.hour === i);
                        const count = hData?.submissionCount || 0;
                        const score = hData?.positivityScore || 0;
                        const isCurrent = i === currentHour;

                        return (
                          <Tooltip key={i}>
                            <TooltipTrigger>
                              <div 
                                className={`w-8 h-12 rounded-md transition-all duration-300 hover:scale-110 flex-shrink-0 ${isCurrent ? 'ring-2 ring-primary animate-pulse' : ''}`}
                                style={{ 
                                  backgroundColor: getHeatmapColor(score, count),
                                  opacity: getHeatmapOpacity(count)
                                }}
                              />
                            </TooltipTrigger>
                            <TooltipContent className="font-mono text-xs">
                              {i === 0 ? "12 AM" : i < 12 ? `${i} AM` : i === 12 ? "12 PM" : `${i - 12} PM`} · {count} submissions · {count > 0 ? `${score}% positive` : "No data"}
                            </TooltipContent>
                          </Tooltip>
                        );
                      })}
                    </div>
                    <div className="flex justify-between font-mono text-[10px] text-muted-foreground uppercase">
                      <span>12am</span>
                      <span>6am</span>
                      <span>12pm</span>
                      <span>6pm</span>
                      <span>11pm</span>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 text-[10px] font-mono uppercase text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-[#ef4444]" /> Stressed
                      </div>
                      <div className="w-4 border-t border-dashed border-border mx-1" />
                      <div className="flex items-center gap-1">
                        <div className="w-2 h-2 rounded-full bg-[#10b981]" /> Energized
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Stats Row Cards */}
          <div className="space-y-6 flex flex-col justify-between">
            <Card className="glass-card border-border flex-1">
              <CardContent className="p-6 flex flex-col items-center justify-center text-center h-full">
                <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground mb-4">Positivity Score</p>
                {statsLoading ? (
                  <Skeleton className="h-12 w-24" />
                ) : (
                  <motion.div 
                    key={stats?.positivityScore}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`text-6xl font-mono font-bold ${scoreColor}`}
                    data-testid="text-positivity-score"
                  >
                    {stats?.positivityScore ?? 0}%
                  </motion.div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <Card className="glass-card border-border">
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="relative">
                    <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping" />
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center relative z-10">
                      <Users className="w-5 h-5 text-primary" />
                    </div>
                  </div>
                  <p className="text-2xl font-sans font-bold" data-testid="text-active-users">{stats?.activeUsers ?? 0}</p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Active</p>
                </CardContent>
              </Card>
              
              <Card className="glass-card border-border">
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="w-10 h-10 bg-secondary/10 rounded-full flex items-center justify-center">
                    <Activity className="w-5 h-5 text-secondary" />
                  </div>
                  <p className="text-2xl font-sans font-bold" data-testid="text-total-submissions">{stats?.totalSubmissions ?? 0}</p>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">Volume</p>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Distribution Bars */}
          <Card className="md:col-span-2 glass-card border-border">
            <CardHeader>
              <CardTitle className="section-label">Market Distribution</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-4">
              {statsLoading ? (
                Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-8 w-full" />)
              ) : stats?.moodCounts && stats.moodCounts.length > 0 ? (
                <motion.div 
                  className="space-y-5"
                  initial="hidden"
                  animate="show"
                  variants={{
                    hidden: { opacity: 0 },
                    show: {
                      opacity: 1,
                      transition: { staggerChildren: 0.1 }
                    }
                  }}
                >
                  {stats.moodCounts.map((mc) => (
                    <motion.div 
                      key={mc.mood} 
                      className="space-y-1.5" 
                      data-testid={`dist-${mc.mood}`}
                      variants={{ hidden: { opacity: 0, x: -20 }, show: { opacity: 1, x: 0 } }}
                    >
                      <div className="flex justify-between font-mono text-sm">
                        <span className="flex items-center gap-2 font-bold">
                          {MOOD_EMOJIS[mc.mood]} <span className="capitalize">{mc.mood.replace('-', ' ')}</span>
                        </span>
                        <span className="text-muted-foreground font-bold">{mc.percentage}% <span className="text-[10px] opacity-70">({mc.count})</span></span>
                      </div>
                      <div className="h-3 w-full bg-muted/50 rounded-full overflow-hidden border border-border/50">
                        <motion.div 
                          initial={{ width: 0 }}
                          animate={{ width: `${mc.percentage}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                          className="h-full relative overflow-hidden"
                          style={{ backgroundColor: MOOD_COLORS[mc.mood] }}
                        >
                          <div className="absolute inset-0 bg-gradient-to-r from-transparent to-white/20" />
                        </motion.div>
                      </div>
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                <div className="text-center py-8 text-muted-foreground font-mono text-sm">No moods traded yet.</div>
              )}
            </CardContent>
          </Card>

          {/* Live Feed */}
          <Card className="glass-card border-border h-[400px] flex flex-col">
            <CardHeader className="pb-4 border-b border-border/50">
              <CardTitle className="section-label flex items-center justify-between">
                <span>Live Feed</span>
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 overflow-y-auto p-0 relative">
              <div className="absolute top-0 left-0 w-full h-4 bg-gradient-to-b from-card to-transparent z-10 pointer-events-none" />
              {feedLoading ? (
                <div className="p-4 space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : feed && feed.length > 0 ? (
                <div className="divide-y divide-border/50 pt-2 pb-4">
                  <AnimatePresence initial={false}>
                    {feed.map((sub) => (
                      <motion.div 
                        key={sub.id}
                        initial={{ opacity: 0, x: 50, scale: 0.95 }}
                        animate={{ opacity: 1, x: 0, scale: 1 }}
                        className="p-4 space-y-2 hover:bg-muted/30 transition-colors"
                        data-testid={`feed-item-${sub.id}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{MOOD_EMOJIS[sub.mood]}</span>
                            <span className="font-mono font-bold text-sm" style={{ color: MOOD_COLORS[sub.mood] }}>
                              {sub.mood.toUpperCase()}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-muted-foreground bg-muted/50 px-2 py-1 rounded">
                            {new Date(sub.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-1.5 bg-background rounded-full overflow-hidden border border-border/30">
                            <div 
                              className="h-full opacity-80" 
                              style={{ width: `${(sub.intensity / 10) * 100}%`, backgroundColor: MOOD_COLORS[sub.mood] }} 
                            />
                          </div>
                          <span className="font-mono text-xs text-muted-foreground w-8 text-right font-bold">
                            {sub.intensity}<span className="text-[10px] opacity-70">/10</span>
                          </span>
                        </div>
                        {sub.note && (
                          <p className="font-mono text-sm text-foreground/80 pt-1 break-words pl-[28px] border-l-2 border-border/50 ml-2 italic">"{sub.note}"</p>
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

