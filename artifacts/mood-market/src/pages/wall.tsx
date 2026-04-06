import { useState, useEffect } from "react";
import { useParams, Link } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { 
  useGetConfessions, 
  usePostConfession, 
  useReactToConfession,
  getGetConfessionsQueryKey,
  ReactBodyReaction
} from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { formatDistanceToNow } from "date-fns";

const AVATARS = ["🦊","🐺","🦋","🐸","🦅","🐙","🦁","🐯","🦄","🐲","🌚"];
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

const formSchema = z.object({
  text: z.string().min(1, "Post cannot be empty").max(120, "Max 120 characters"),
  mood: z.string().min(1, "Please select a mood"),
});

export default function Wall() {
  const { roomId } = useParams<{ roomId: string }>();
  const sessionId = useSession();
  const queryClient = useQueryClient();

  const [myAvatar, setMyAvatar] = useState<string>("🌚");

  useEffect(() => {
    if (typeof window === "undefined") return;
    let storedAvatar = localStorage.getItem(`mm_avatar_${sessionId}`);
    if (!storedAvatar) {
      storedAvatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
      localStorage.setItem(`mm_avatar_${sessionId}`, storedAvatar);
    }
    setMyAvatar(storedAvatar);
  }, [sessionId]);

  const { data: confessions } = useGetConfessions(roomId || "", {
    query: { enabled: !!roomId, queryKey: getGetConfessionsQueryKey(roomId || "") }
  });

  const postMutation = usePostConfession();
  const reactMutation = useReactToConfession();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      text: "",
      mood: "neutral",
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    if (!roomId) return;
    postMutation.mutate(
      {
        roomId,
        data: {
          text: values.text,
          mood: values.mood,
          sessionId,
          avatar: myAvatar
        }
      },
      {
        onSuccess: () => {
          form.reset({ text: "", mood: "neutral" });
          queryClient.invalidateQueries({ queryKey: getGetConfessionsQueryKey(roomId) });
        }
      }
    );
  };

  const handleReact = (confessionId: string, reaction: ReactBodyReaction) => {
    if (!roomId) return;
    
    const reactionsStr = localStorage.getItem(`mm_reactions_${roomId}`);
    const reactions = reactionsStr ? JSON.parse(reactionsStr) : {};
    if (reactions[confessionId]) return; // already reacted

    reactMutation.mutate(
      {
        roomId,
        confessionId,
        data: { reaction, sessionId }
      },
      {
        onSuccess: () => {
          reactions[confessionId] = reaction;
          localStorage.setItem(`mm_reactions_${roomId}`, JSON.stringify(reactions));
          queryClient.invalidateQueries({ queryKey: getGetConfessionsQueryKey(roomId) });
        }
      }
    );
  };

  const hasReacted = (confessionId: string) => {
    if (typeof window === "undefined") return false;
    const reactionsStr = localStorage.getItem(`mm_reactions_${roomId}`);
    const reactions = reactionsStr ? JSON.parse(reactionsStr) : {};
    return !!reactions[confessionId];
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 pb-24">
      <div className="max-w-3xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-4xl font-sans font-bold">Confession Wall</h1>
            <p className="text-muted-foreground font-mono mt-1">Anonymous drops. Speak your mind.</p>
          </div>
          <Link href={`/room/${roomId}/dashboard`}>
            <Button variant="outline" className="font-mono text-sm uppercase tracking-wider font-bold">
              Dashboard
            </Button>
          </Link>
        </header>

        {/* Input Area */}
        <Card className="glass-card border-border border-l-4 border-l-primary">
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="flex gap-4">
                  <div className="text-4xl mt-1">{myAvatar}</div>
                  <div className="flex-1 space-y-4">
                    <FormField
                      control={form.control}
                      name="text"
                      render={({ field }) => (
                        <FormItem>
                          <FormControl>
                            <Textarea 
                              placeholder="Drop a thought (max 120 chars)..." 
                              className="resize-none font-mono text-lg border-none focus-visible:ring-0 px-0 bg-transparent"
                              maxLength={120}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    
                    <div className="flex items-center justify-between border-t border-border pt-4">
                      <FormField
                        control={form.control}
                        name="mood"
                        render={({ field }) => (
                          <FormItem className="w-40">
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger className="h-9 border-border bg-card font-mono text-xs">
                                  <SelectValue placeholder="Mood" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {Object.keys(MOOD_COLORS).map(m => (
                                  <SelectItem key={m} value={m} className="capitalize font-mono text-xs">
                                    #{m}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </FormItem>
                        )}
                      />
                      
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-mono text-muted-foreground">{form.watch("text").length}/120</span>
                        <Button 
                          type="submit" 
                          size="sm" 
                          className="bg-primary text-primary-foreground font-bold font-mono uppercase"
                          disabled={postMutation.isPending || !form.watch("text").trim()}
                        >
                          Post
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Feed */}
        <div className="space-y-4">
          <AnimatePresence>
            {confessions?.map((confession) => (
              <motion.div
                key={confession.id}
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full"
              >
                <Card 
                  className="glass-card overflow-hidden" 
                  style={{ borderLeft: `4px solid ${MOOD_COLORS[confession.mood] || "var(--color-border)"}` }}
                >
                  <CardContent className="p-4 sm:p-6 space-y-4">
                    <div className="flex items-start gap-4">
                      <div className="text-3xl">{confession.avatar}</div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold" style={{ color: MOOD_COLORS[confession.mood] }}>
                            #{confession.mood}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(confession.timestamp), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="font-sans text-lg md:text-xl leading-snug">{confession.text}</p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 pt-2 ml-12">
                      {[
                        { id: "thumbsUp", emoji: "👍" },
                        { id: "heart", emoji: "❤️" },
                        { id: "cry", emoji: "😢" },
                        { id: "laugh", emoji: "😂" },
                      ].map(rx => {
                        const count = confession.reactions[rx.id as keyof typeof confession.reactions] || 0;
                        const reacted = hasReacted(confession.id);
                        return (
                          <button
                            key={rx.id}
                            onClick={() => handleReact(confession.id, rx.id as ReactBodyReaction)}
                            disabled={reacted || reactMutation.isPending}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border transition-colors ${
                              reacted ? "opacity-50 cursor-not-allowed" : "hover:bg-muted"
                            } ${count > 0 ? "border-border bg-card/50" : "border-transparent text-muted-foreground"}`}
                          >
                            <span>{rx.emoji}</span>
                            {count > 0 && <span>{count}</span>}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
          {confessions?.length === 0 && (
            <div className="text-center py-12 font-mono text-muted-foreground">
              The wall is empty. Be the first to drop a thought.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
