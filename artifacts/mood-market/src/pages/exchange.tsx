import { useState } from "react";
import { useParams, Link } from "wouter";
import { motion } from "framer-motion";
import { 
  useGetRoomTrades, 
  useExecuteTrade, 
  getGetRoomTradesQueryKey,
  TradeBodyMood,
  TradeBodyAction
} from "@workspace/api-client-react";
import { useSession } from "@/hooks/use-session";
import { useSound } from "@/hooks/use-sound";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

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

export default function Exchange() {
  const { roomId } = useParams<{ roomId: string }>();
  const sessionId = useSession();
  const { playSound } = useSound();
  const queryClient = useQueryClient();

  const [tradeFlash, setTradeFlash] = useState<{ mood: string, action: string } | null>(null);

  const { data: summary } = useGetRoomTrades(roomId || "", {
    query: { enabled: !!roomId, queryKey: getGetRoomTradesQueryKey(roomId || "") }
  });

  const executeTradeMutation = useExecuteTrade();

  const handleTrade = (mood: string, action: string) => {
    if (!roomId) return;

    // Check if already traded
    const existingTradesStr = localStorage.getItem(`mm_trades_${roomId}`);
    const existingTrades = existingTradesStr ? JSON.parse(existingTradesStr) : {};
    if (existingTrades[mood]) return; // Already traded this mood

    executeTradeMutation.mutate(
      {
        roomId,
        data: {
          mood: mood as TradeBodyMood,
          action: action as TradeBodyAction,
          sessionId
        }
      },
      {
        onSuccess: (data) => {
          // Play sound
          playSound(action === "buy" ? "buy" : "sell");
          
          // Flash animation
          setTradeFlash({ mood, action });
          setTimeout(() => setTradeFlash(null), 500);

          // Update local storage
          existingTrades[mood] = action;
          localStorage.setItem(`mm_trades_${roomId}`, JSON.stringify(existingTrades));

          // Invalidate cache
          queryClient.invalidateQueries({ queryKey: getGetRoomTradesQueryKey(roomId) });
        }
      }
    );
  };

  const getExistingTrade = (mood: string) => {
    if (typeof window === "undefined") return null;
    const existingTradesStr = localStorage.getItem(`mm_trades_${roomId}`);
    if (!existingTradesStr) return null;
    const existingTrades = JSON.parse(existingTradesStr);
    return existingTrades[mood] || null;
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 pb-24">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <h1 className="text-4xl font-sans font-bold">Emotion Exchange</h1>
            <p className="text-muted-foreground font-mono mt-1">Trade sentiments. Buy what you feel, sell what you resist.</p>
          </div>
          <Link href={`/room/${roomId}/dashboard`}>
            <Button variant="outline" className="font-mono text-sm uppercase tracking-wider font-bold">
              Back to Dashboard
            </Button>
          </Link>
        </header>

        {/* Summary Card */}
        {summary && (
          <Card className="glass-card border-border">
            <CardHeader>
              <CardTitle className="section-label">Trading Floor Summary</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="space-y-1">
                <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider">Overall Market</p>
                <p className="text-2xl font-bold font-sans capitalize">{summary.marketSentiment}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider">Total Trades</p>
                <p className="text-2xl font-bold font-sans">{summary.totalTrades}</p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider text-emerald-500">Most Bullish</p>
                <p className="text-2xl font-bold font-sans capitalize">
                  {summary.mostBullish ? `${MOOD_EMOJIS[summary.mostBullish]} ${summary.mostBullish.replace("-", " ")}` : "--"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-sm font-mono text-muted-foreground uppercase tracking-wider text-destructive">Most Bearish</p>
                <p className="text-2xl font-bold font-sans capitalize">
                  {summary.mostBearish ? `${MOOD_EMOJIS[summary.mostBearish]} ${summary.mostBearish.replace("-", " ")}` : "--"}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Trading Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {summary?.trades.map((trade) => {
            const myTrade = getExistingTrade(trade.mood);
            const isFlashingBuy = tradeFlash?.mood === trade.mood && tradeFlash?.action === "buy";
            const isFlashingSell = tradeFlash?.mood === trade.mood && tradeFlash?.action === "sell";

            return (
              <Card key={trade.mood} className="glass-card border-border overflow-hidden flex flex-col">
                <CardContent className="p-6 flex flex-col h-full space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="text-4xl">{MOOD_EMOJIS[trade.mood]}</span>
                      <h3 className="font-sans font-bold text-xl capitalize">{trade.mood.replace("-", " ")}</h3>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="text-xs font-mono text-muted-foreground uppercase">Net</span>
                      <span className={`font-mono font-bold text-xl ${
                        trade.net > 0 ? "text-emerald-500" : trade.net < 0 ? "text-destructive" : "text-muted-foreground"
                      }`}>
                        {trade.net > 0 ? "+" : ""}{trade.net}
                        {trade.net > 0 ? " 📈" : trade.net < 0 ? " 📉" : " ➡️"}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-auto">
                    <motion.div animate={isFlashingBuy ? { backgroundColor: ["var(--color-card)", "#10b981", "var(--color-card)"] } : {}}>
                      <Button 
                        variant="outline"
                        className={`w-full flex flex-col h-auto py-2 gap-1 ${myTrade === "buy" ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-600 dark:text-emerald-400" : ""}`}
                        disabled={!!myTrade || executeTradeMutation.isPending}
                        onClick={() => handleTrade(trade.mood, "buy")}
                      >
                        <span className="text-xs uppercase tracking-wider">Buy ({trade.buys})</span>
                        <span className="text-xs opacity-70">I feel this</span>
                        {myTrade === "buy" && <span className="absolute top-1 right-2 text-xs">✓</span>}
                      </Button>
                    </motion.div>
                    
                    <motion.div animate={isFlashingSell ? { backgroundColor: ["var(--color-card)", "#ef4444", "var(--color-card)"] } : {}}>
                      <Button 
                        variant="outline"
                        className={`w-full flex flex-col h-auto py-2 gap-1 ${myTrade === "sell" ? "bg-destructive/20 border-destructive/50 text-destructive" : ""}`}
                        disabled={!!myTrade || executeTradeMutation.isPending}
                        onClick={() => handleTrade(trade.mood, "sell")}
                      >
                        <span className="text-xs uppercase tracking-wider">Sell ({trade.sells})</span>
                        <span className="text-xs opacity-70">Pushing back</span>
                        {myTrade === "sell" && <span className="absolute top-1 right-2 text-xs">✓</span>}
                      </Button>
                    </motion.div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

      </div>
    </div>
  );
}
