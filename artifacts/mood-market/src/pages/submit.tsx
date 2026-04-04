import { useState, useEffect } from "react";
import { useLocation, useParams, Link } from "wouter";
import { motion } from "framer-motion";
import { useSubmitMood, SubmitMoodBodyMood, useValidateRoom } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "@/hooks/use-session";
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
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const sessionId = useSession();
  
  const [selectedMood, setSelectedMood] = useState<string | null>(null);
  const [intensity, setIntensity] = useState<number>(5);
  const [note, setNote] = useState<string>("");
  const [cooldownRemaining, setCooldownRemaining] = useState<number>(0);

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
          const cooldownEnd = Date.now() + COOLDOWN_MS;
          localStorage.setItem(`mm_cooldown_${roomId}`, cooldownEnd.toString());
          setCooldownRemaining(COOLDOWN_MS);
          
          toast({
            title: "Dropped into Market",
            description: "Your mood has been recorded.",
          });
          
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
    <div className="min-h-screen max-w-3xl mx-auto p-4 md:p-6 pb-24">
      <header className="flex justify-between items-center mb-8 pt-4">
        <Link href="/" className="text-muted-foreground hover:text-foreground font-mono text-sm uppercase tracking-wider" data-testid="link-home">
          ← Leave Floor
        </Link>
        <Link href={`/room/${roomId}/dashboard`} className="text-primary hover:text-primary/80 font-mono text-sm uppercase tracking-wider font-bold" data-testid="link-dashboard">
          View Live Market →
        </Link>
      </header>

      <div className="space-y-8">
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
                className="relative flex flex-col items-center justify-center p-6 rounded-xl border transition-colors h-[120px]"
                style={{
                  borderColor: isSelected ? m.color : "var(--color-border)",
                  backgroundColor: isSelected ? `${m.color}26` : "var(--color-card)",
                  boxShadow: isSelected ? `0 0 20px ${m.color}33` : "none",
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

        {selectedMood && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
            <Card className="bg-card/50 border-border">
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
                    className="resize-none h-24 bg-background border-border focus-visible:ring-primary font-mono"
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
              className="w-full h-16 text-lg font-bold bg-primary hover:bg-primary/90 text-white rounded-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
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
