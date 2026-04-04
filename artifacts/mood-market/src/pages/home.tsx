import { Link } from "wouter";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
      {/* Decorative background elements */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/10 rounded-full blur-[128px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-secondary/10 rounded-full blur-[128px] pointer-events-none" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="max-w-2xl mx-auto space-y-8 relative z-10"
      >
        <div className="space-y-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.5 }}
            className="inline-block px-4 py-1.5 rounded-full border border-border bg-card/50 text-sm font-mono text-muted-foreground mb-4"
          >
            Live Sentiment Tracking
          </motion.div>
          <h1 className="text-6xl md:text-8xl font-bold tracking-tighter" data-testid="heading-title">
            MoodMarket
          </h1>
          <p className="text-xl md:text-2xl text-muted-foreground max-w-xl mx-auto font-mono mt-6 leading-relaxed" data-testid="text-subtitle">
            Emotions as Economy. Trade your moods, measure vibes, and watch group sentiment become a living chart.
          </p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-12">
          <Link href="/create" className="w-full sm:w-auto">
            <Button size="lg" className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-primary-foreground font-sans font-bold text-lg h-14 px-8 rounded-none transition-transform hover:scale-105" data-testid="link-create">
              Create Room
            </Button>
          </Link>
          <Link href="/join" className="w-full sm:w-auto">
            <Button size="lg" variant="outline" className="w-full sm:w-auto border-border hover:bg-card text-foreground font-sans font-bold text-lg h-14 px-8 rounded-none transition-transform hover:scale-105" data-testid="link-join">
              Join Room
            </Button>
          </Link>
        </div>
      </motion.div>
    </div>
  );
}
