import { useState, useEffect } from "react";
import { useLocation, useParams, Link } from "wouter";
import { motion } from "framer-motion";
import { useSubmitMood, SubmitMoodBodyMood, useValidateRoom } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "@/hooks/use-session";
import { useSound } from "@/hooks/use-sound";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";

const MOODS = [
  { id: "frustrated", emoji: "😤", label: "Frustrated", color: "#ef4444" },
  { id: "anxious", emoji: "😰", label: "Anxious", color: "#f97316" },
  { id: "burnt-out", emoji: "🥴", label: "Burnt Out", color: "#6366f1" },
  { id: "neutral", emoji: "😐", label: "Neutral", color: "#6b7280" },
  { id: "focused", emoji: "🎯", label: "Focused", color: "#06b6d4" },
  { id: "excited", emoji: "🚀", label: "Excited", color: "#10b981" },
  { id: "happy", emoji: "😄", label: "Happy", color: "#f59e0b" },
  { id: "inspired", emoji: "✨", label: "Inspired", color: "#ec4899" },
] as const;

const COOLDOWN_MINUTES = 30;
const COOLDOWN_MS = COOLDOWN_MINUTES * 60 * 1000;

export default function SubmitMood() {
  const { roomId } = useParams<{ roomId: string }>();
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const sessionId = useSession();
  const { playSound } = useSound();
  
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [intensity, setIntensity] = useState<number>(5);
  const [note, setNote] = useState<string>("");
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

  const [streak, setStreak] = useState<number>(0);
  const [streakHistory, setStreakHistory] = useState<boolean[]>([false, false, false, false, false, false, false]);

  useEffect(() => {
    // Parse query params for pre-selected mood
    const searchParams = new URLSearchParams(window.location.search);
    const preselectedMood = searchParams.get("mood");
    if (preselectedMood && MOODS.find(m => m.id === preselectedMood)) {
      setSelectedMood(preselectedMood);
    }
  }, []);

  useEffect(() => {
    // Streak logic on mount
    const storedStreak = parseInt(localStorage.getItem("mm_streak") || "0");
    const lastDateStr = localStorage.getItem("mm_last_date");
    const historyStr = localStorage.getItem("mm_streak_history");
    
    let currentStreak = storedStreak;
    let history = historyStr ? JSON.parse(historyStr) : [false, false, false, false, false, false, false];

    if (lastDateStr) {
      const lastDate = new Date(lastDateStr);
      lastDate.setHours(0, 0, 0, 0);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const diffTime = Math.abs(today.getTime() - lastDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
      
      if (diffDays > 1) {
        // Reset streak
        currentStreak = 0;
        localStorage.setItem("mm_streak", "0");
        // shift history by diffDays
        history = [...Array(Math.min(diffDays, 7)).fill(false), ...history].slice(0, 7);
        localStorage.setItem("mm_streak_history", JSON.stringify(history));
      }
    }
    
    setStreak(currentStreak);
    setStreakHistory(history);
  }, []);

  const { isError, error } = useValidateRoom(roomId || "", {
    query: {
      enabled: !!roomId,
      retry: false,
    }
  });

  const submitMoodMutation = useSubmitMood();

  useEffect(() => {
    if (isError) {
      toast({
        title: "Room Not Found",
        description: "This market might be closed or doesn't exist.",
        variant: "destructive",
      });
      setLocation("/");
    }
  }, [isError, setLocation, toast]);

  useEffect(() => {
    if (!roomId) return;
    
    const checkCooldown = () => {
      const cooldownEnd = localStorage.getItem(`mm_cooldown_${roomId}`);
      if (cooldownEnd) {
        const remaining = parseInt(cooldownEnd) - Date.now();
        if (remaining > 0) {
          setCooldownRemaining(remaining);
        } else {
          setCooldownRemaining(0);
          localStorage.removeItem(`mm_cooldown_${roomId}`);
        }
      }
    };
    
    checkCooldown();
    const interval = setInterval(checkCooldown, 1000);
    return () => clearInterval(interval);
  }, [roomId]);

  const formatCooldown = (ms: number) => {
    const totalSeconds = Math.ceil(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  };

  const updateStreakAfterSubmit = () => {
    const storedStreak = parseInt(localStorage.getItem("mm_streak") || "0");
    const lastDateStr = localStorage.getItem("mm_last_date");
    const historyStr = localStorage.getItem("mm_streak_history");
    let history = historyStr ? JSON.parse(historyStr) : [false, false, false, false, false, false, false];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    let isSameDay = false;
    if (lastDateStr) {
      const lastDate = new Date(lastDateStr);
      lastDate.setHours(0, 0, 0, 0);
      isSameDay = today.getTime() === lastDate.getTime();
    }
    
    if (!isSameDay) {
      const newStreak = storedStreak + 1;
      localStorage.setItem("mm_streak", newStreak.toString());
      localStorage.setItem("mm_last_date", new Date().toISOString());
      history = [true, ...history.slice(0, 6)];
      localStorage.setItem("mm_streak_history", JSON.stringify(history));
      setStreak(newStreak);
      setStreakHistory(history);
    }
  };

  const handleSubmit = () => {
    if (!selectedMood || !roomId || cooldownRemaining > 0) return;

    submitMoodMutation.mutate(
      {
        roomId,
        data: {
          mood: selectedMood as SubmitMoodBodyMood,
          intensity,
          note: note.trim() || undefined,
          sessionId
        }
      },
      {
        onSuccess: () => {
          playSound("submit");
          const cooldownEnd = Date.now() + COOLDOWN_MS;
          localStorage.setItem(`mm_cooldown_${roomId}`, cooldownEnd.toString());
          setCooldownRemaining(COOLDOWN_MS);
          
          updateStreakAfterSubmit();
          
          toast({
            title: "Dropped into Market",
            description: "Your mood has been recorded.",
          });
          
          // clear query params
          setLocation(`/room/${roomId}/submit`, { replace: true });
          
          setSelectedMood(null);
          setNote("");
          setIntensity(5);
        },
        onError: () => {
          toast({
            title: "Submission Failed",
            description: "Could not record your mood. Try again.",
            variant: "destructive"
          });
        }
      }
    );
  };

  return (
    <div className="min-h-[100dvh] max-w-3xl mx-auto p-4 md:p-6 pb-24">
      <header className="flex justify-between items-center mb-8 pt-4">
        <Link href="/" className="text-muted-foreground hover:text-foreground font-mono text-sm uppercase tracking-wider font-bold z-10" data-testid="link-home">
          ← Leave Floor
        </Link>
        <Link href={`/room/${roomId}/dashboard`} className="text-primary hover:text-primary/80 font-mono text-sm uppercase tracking-wider font-bold z-10" data-testid="link-dashboard">
          View Live Market →
        </Link>
      </header>

      <div className="space-y-8 z-10 relative">
        <div>
          <h1 className="text-3xl md:text-5xl font-bold font-sans mb-2" data-testid="text-title">How is the vibe?</h1>
          <p className="text-muted-foreground font-mono">Select your current state. Anonymous & secure.</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="grid-moods">
          {MOODS.map((m) => {
            const isSelected = selectedMood === m.id;
            const isAnySelected = selectedMood !== null;
            
            return (
              <motion.button
                key={m.id}
                onClick={() => setSelectedMood(m.id)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                animate={{
                  scale: isSelected ? 1.05 : 1,
                  opacity: !isAnySelected || isSelected ? 1 : 0.5,
                }}
                transition={{ duration: 0.2 }}
                className={`relative flex flex-col items-center justify-center p-6 rounded-xl transition-all h-[120px] ${!isSelected ? "glass-card border-border hover:border-primary/50" : ""}`}
                style={{
                  borderColor: isSelected ? m.color : undefined,
                  backgroundColor: isSelected ? `${m.color}26` : undefined,
                  boxShadow: isSelected ? `0 0 20px ${m.color}33, inset 0 0 10px ${m.color}11` : "none",
                  borderWidth: isSelected ? "2px" : "1px"
                }}
                data-testid={`btn-mood-${m.id}`}
              >
                <span className="text-4xl mb-2">{m.emoji}</span>
                <span className="font-mono text-sm font-bold" style={{ color: isSelected ? m.color : "var(--color-foreground)" }}>
                  {m.label}
                </span>
              </motion.button>
            );
          })}
        </div>

        {/* Streak Tracker Badge */}
        <div className="flex flex-col items-center justify-center pt-4">
          <div className="glass-card px-6 py-3 rounded-full flex items-center gap-4 border-border shadow-sm">
            <span className="text-orange-500 font-bold font-sans text-lg">🔥 {streak} Day Streak!</span>
            <div className="flex gap-1.5 border-l border-border pl-4">
              {streakHistory.map((dayActive, i) => (
                <div 
                  key={i} 
                  className={`w-3 h-3 rounded-full ${dayActive ? "bg-orange-500 shadow-[0_0_8px_#f97316]" : "bg-muted-foreground/30"}`}
                  title={i === 0 ? "Today" : `${i} days ago`}
                />
              ))}
            </div>
          </div>
          {streak > 0 && streak % 3 === 0 && streak < 7 && <span className="text-xs font-mono text-muted-foreground mt-2 font-bold text-orange-500/80">Consistent! 🎯</span>}
          {streak >= 7 && streak < 14 && <span className="text-xs font-mono text-muted-foreground mt-2 font-bold text-orange-500/80">Week Warrior! ⚡</span>}
          {streak >= 14 && streak < 30 && <span className="text-xs font-mono text-muted-foreground mt-2 font-bold text-orange-500/80">Mood Master! 👑</span>}
          {streak >= 30 && <span className="text-xs font-mono text-muted-foreground mt-2 font-bold text-orange-500/80">Legendary! 🏆</span>}
        </div>

        {selectedMood && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <Card className="glass-card border-border">
              <CardContent className="pt-6 space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <label className="font-mono text-sm font-bold uppercase tracking-wider text-muted-foreground">Intensity</label>
                    <span className="font-mono font-bold text-primary">{intensity}/10</span>
                  </div>
                  <Slider 
                    value={[intensity]} 
                    min={1} 
                    max={10} 
                    step={1}
                    onValueChange={(vals) => setIntensity(vals[0])}
                    className="py-4"
                    data-testid="slider-intensity"
                  />
                </div>

                <div className="space-y-4">
                  <label className="font-mono text-sm font-bold uppercase tracking-wider text-muted-foreground">Optional Note (max 100 chars)</label>
                  <Textarea 
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 100))}
                    placeholder="What's driving this mood?"
                    className="resize-none h-24 bg-background/50 border-border focus-visible:ring-primary font-mono"
                    maxLength={100}
                    data-testid="input-note"
                  />
                  <div className="text-right text-xs text-muted-foreground font-mono">
                    {note.length}/100
                  </div>
                </div>
              </CardContent>
            </Card>

            <Button 
              size="lg" 
              className="w-full h-16 text-lg font-bold bg-primary hover:bg-primary/90 text-white rounded-none transition-all disabled:opacity-50 disabled:cursor-not-allowed font-sans uppercase tracking-wider"
              onClick={handleSubmit}
              disabled={submitMoodMutation.isPending || cooldownRemaining > 0}
              data-testid="btn-submit"
            >
              {cooldownRemaining > 0 
                ? `Next submission in: ${formatCooldown(cooldownRemaining)}` 
                : submitMoodMutation.isPending 
                  ? "Processing..." 
                  : "Drop into Market"}
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}

