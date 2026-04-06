import { useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Play, X } from "lucide-react";

const QUESTIONS = [
  {
    id: "q1",
    text: "How is your energy level right now?",
    options: [
      { id: "o1", text: "Buzzing with energy", emoji: "⚡", value: "positive" },
      { id: "o2", text: "Normal, steady", emoji: "😌", value: "neutral" },
      { id: "o3", text: "Completely drained", emoji: "😴", value: "negative" },
      { id: "o4", text: "Running on empty", emoji: "🔋", value: "negative" },
    ]
  },
  {
    id: "q2",
    text: "When you think about your tasks today...",
    options: [
      { id: "o1", text: "Pumped to tackle everything", emoji: "🚀", value: "positive" },
      { id: "o2", text: "Just another day", emoji: "😐", value: "neutral" },
      { id: "o3", text: "Feeling overwhelmed", emoji: "😰", value: "negative" },
      { id: "o4", text: "Can not even start", emoji: "🥴", value: "negative" },
    ]
  },
  {
    id: "q3",
    text: "How did you sleep last night?",
    options: [
      { id: "o1", text: "Amazing, fully rested", emoji: "😴", value: "positive" },
      { id: "o2", text: "Okay, could be better", emoji: "🌙", value: "neutral" },
      { id: "o3", text: "Barely slept at all", emoji: "😵", value: "negative" },
      { id: "o4", text: "Sleep is a myth for me", emoji: "☕", value: "negative" },
    ]
  },
  {
    id: "q4",
    text: "Right now your mind feels...",
    options: [
      { id: "o1", text: "Laser sharp and focused", emoji: "🎯", value: "positive" },
      { id: "o2", text: "A bit scattered", emoji: "💭", value: "neutral" },
      { id: "o3", text: "Complete chaos", emoji: "🌪️", value: "negative" },
      { id: "o4", text: "Totally blank/numb", emoji: "😶", value: "negative" },
    ]
  },
  {
    id: "q5",
    text: "If your mood was weather...",
    options: [
      { id: "o1", text: "Bright sunny clear skies", emoji: "☀️", value: "positive" },
      { id: "o2", text: "Mostly clear, few clouds", emoji: "🌤️", value: "positive" }, // treated as positive per rules
      { id: "o3", text: "Grey and rainy", emoji: "🌧️", value: "negative" },
      { id: "o4", text: "Full thunderstorm", emoji: "⛈️", value: "negative" },
    ]
  }
];

const MEDIA_MAPPING: Record<string, { songs: any[], movies: any[], color: string, emoji: string, desc: string }> = {
  frustrated: {
    color: "#ef4444", emoji: "😤", desc: "You are feeling blocked or agitated. Channel this fire into something productive.",
    songs: [{title:"Lose Yourself - Eminem",videoId:"_Yhyp-_hX2s"},{title:"Break Stuff - Limp Bizkit",videoId:"ZpUYjpKg9KY"},{title:"Numb - Linkin Park",videoId:"kXYiU_JCYtU"}],
    movies: [{title:"Whiplash (2014)",videoId:"7d_jQycdQGo",tag:"Channel frustration into greatness"},{title:"Rocky (1976)",videoId:"2aZak9cMWmg",tag:"Fight back when world pushes you"}]
  },
  anxious: {
    color: "#f97316", emoji: "😰", desc: "Your nervous system is on high alert. Take a deep breath. It is going to be okay.",
    songs: [{title:"Breathe Me - Sia",videoId:"SbBenuxFbns"},{title:"The Night Will Always Win - MCR",videoId:"RRKJiM9Njr8"},{title:"Anxiety - Julia Michaels",videoId:"nSDanX1BQIY"}],
    movies: [{title:"Inside Out (2015)",videoId:"seMwpP0yeu4",tag:"Understanding your emotions"},{title:"The Secret Life of Walter Mitty",videoId:"QD6cy4PBQPI",tag:"Overcome fear, live fully"}]
  },
  "burnt-out": {
    color: "#6366f1", emoji: "🥴", desc: "You are running on empty. It is time to pause, rest, and reset your boundaries.",
    songs: [{title:"Tired - Alan Walker",videoId:"nEq45TjnMsM"},{title:"Let Her Go - Passenger",videoId:"RBumgq5yVrA"},{title:"Unwell - Matchbox Twenty",videoId:"W5wjyZkPMEU"}],
    movies: [{title:"The Secret (2006)",videoId:"l3pWFRKMNBs",tag:"Rediscover your inner power"},{title:"Eat Pray Love",videoId:"b4RZXS_JLig",tag:"It is okay to rest and reset"}]
  },
  neutral: {
    color: "#6b7280", emoji: "😐", desc: "You are cruising at a steady altitude. A perfect time to build quiet momentum.",
    songs: [{title:"Weightless - Marconi Union",videoId:"UfcAVejslrU"},{title:"Clair de Lune - Debussy",videoId:"CvFH_6DNRCY"},{title:"Lo-fi Hip Hop Radio",videoId:"jfKfPfyJRdk"}],
    movies: [{title:"Peaceful Warrior (2006)",videoId:"3FeAeKQ9CJQ",tag:"Find meaning in ordinary moments"},{title:"The Pursuit of Happyness",videoId:"DMOBlEcRuw8",tag:"Small steps, big journey"}]
  },
  focused: {
    color: "#06b6d4", emoji: "🎯", desc: "Your mind is clear and locked in. Ride this wave of deep concentration.",
    songs: [{title:"Interstellar Theme - Hans Zimmer",videoId:"UDVtMYqUAyw"},{title:"Time - Hans Zimmer",videoId:"RxabLA7UQ9k"},{title:"Deep Focus - Study Music",videoId:"5qap5aO4i9A"}],
    movies: [{title:"The Social Network (2010)",videoId:"lB95KLmpLR8",tag:"Build something remarkable"},{title:"Steve Jobs (2015)",videoId:"aEr6K1bwIVs",tag:"Obsess over what matters"}]
  },
  excited: {
    color: "#10b981", emoji: "🚀", desc: "You are buzzing with positive energy! Share this vibe and make things happen.",
    songs: [{title:"Can't Stop the Feeling - Timberlake",videoId:"ru0K8uYEZWw"},{title:"Happy - Pharrell Williams",videoId:"ZbZSe6N_BXs"},{title:"Uptown Funk - Bruno Mars",videoId:"OPf0YbXqDm0"}],
    movies: [{title:"The Greatest Showman",videoId:"AHD0p508W34",tag:"Dream bigger than imagination"},{title:"La La Land (2016)",videoId:"0pdqf4P9MB8",tag:"Chase what sets your soul on fire"}]
  },
  happy: {
    color: "#f59e0b", emoji: "😄", desc: "Everything feels right. Soak in this joy and let it fuel your day.",
    songs: [{title:"Good as Hell - Lizzo",videoId:"SmbmeOgWsqE"},{title:"Walking on Sunshine - Katrina",videoId:"iPUmE-tne5U"},{title:"Best Day of My Life - American Authors",videoId:"Y66j_BUCBMY"}],
    movies: [{title:"Soul (2020)",videoId:"xOsLIiBStEs",tag:"Celebrate being alive"},{title:"Yes Man (2008)",videoId:"yblLMMg3UOk",tag:"Say yes to everything good"}]
  },
  inspired: {
    color: "#ec4899", emoji: "✨", desc: "You see possibilities everywhere. Create something beautiful today.",
    songs: [{title:"Eye of the Tiger - Survivor",videoId:"btPJPFnesV4"},{title:"Hall of Fame - The Script",videoId:"mk48xRzuNvA"},{title:"Believer - Imagine Dragons",videoId:"7wtfhZwyrcc"}],
    movies: [{title:"Dead Poets Society",videoId:"veT7LgCCrFk",tag:"Carpe Diem - seize the day"},{title:"Good Will Hunting",videoId:"PtOoaFHMd6c",tag:"You are more than you think"}]
  }
};

export default function Quiz() {
  const [, setLocation] = useLocation();
  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const [result, setResult] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);

  const handleAnswer = (value: string) => {
    if (isAnswering) return;
    setIsAnswering(true);

    const newAnswers = [...answers, value];
    setAnswers(newAnswers);

    if (currentStep < QUESTIONS.length - 1) {
      setCurrentStep(prev => prev + 1);
      setTimeout(() => setIsAnswering(false), 350);
    } else {
      calculateResult(newAnswers);
    }
  };

  const calculateResult = (finalAnswers: string[]) => {
    const posCount = finalAnswers.filter(a => a === "positive").length;
    const negCount = finalAnswers.filter(a => a === "negative").length;
    
    let finalMood = "neutral";
    if (posCount >= 4) {
      finalMood = Math.random() > 0.5 ? "excited" : "happy";
    } else if (posCount === 3) {
      finalMood = Math.random() > 0.5 ? "focused" : "inspired";
    } else if (posCount === 2 && negCount <= 2) {
      finalMood = "neutral";
    } else {
      const negativeMoods = ["frustrated", "anxious", "burnt-out"];
      finalMood = negativeMoods[Math.floor(Math.random() * negativeMoods.length)];
    }
    
    setResult(finalMood);
  };

  const submitMood = () => {
    const lastRoom = localStorage.getItem("mm_last_room");
    if (lastRoom) {
      setLocation(`/room/${lastRoom}/submit?mood=${result}`);
    } else {
      setLocation(`/`); // No room to go to
    }
  };

  const retake = () => {
    setCurrentStep(0);
    setAnswers([]);
    setResult(null);
  };

  if (result) {
    const moodData = MEDIA_MAPPING[result];
    
    return (
      <div className="min-h-screen bg-background pb-24 p-4 md:p-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row gap-8">
          
          {/* Left Column: Result */}
          <div className="md:w-1/3 space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
            <div className="text-center md:text-left space-y-4">
              <div className="text-8xl mb-6">{moodData.emoji}</div>
              <h1 className="text-5xl font-bold font-sans capitalize" style={{ color: moodData.color }}>
                {result.replace("-", " ")}
              </h1>
              <p className="text-xl text-muted-foreground font-mono">
                {moodData.desc}
              </p>
            </div>
            
            <div className="space-y-4 pt-8">
              <h2 className="section-label">Your Mood Playlist + Watchlist</h2>
              <Button 
                size="lg" 
                className="w-full h-16 text-lg font-bold text-white rounded-none"
                style={{ backgroundColor: moodData.color }}
                onClick={submitMood}
              >
                Submit this mood
              </Button>
              <Button 
                variant="outline" 
                size="lg" 
                className="w-full h-14"
                onClick={retake}
              >
                Retake Quiz
              </Button>
            </div>
          </div>

          {/* Right Column: Media */}
          <div className="md:w-2/3 space-y-8 animate-in fade-in slide-in-from-bottom-12 duration-700 delay-200">
            <div className="space-y-4">
              <h3 className="text-2xl font-sans font-bold flex items-center gap-2">
                <span className="text-primary">🎵</span> Songs for this state
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {moodData.songs.map((song, i) => (
                  <Card key={i} className="glass-card overflow-hidden group cursor-pointer border-border hover:border-primary/50 transition-colors" onClick={() => setActiveVideo(song.videoId)}>
                    <div className="relative aspect-video">
                      <img src={`https://img.youtube.com/vi/${song.videoId}/mqdefault.jpg`} alt={song.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 group-hover:brightness-110" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-12 h-12 text-white fill-white" />
                      </div>
                    </div>
                    <CardContent className="p-3">
                      <p className="font-mono text-sm font-bold truncate" title={song.title}>{song.title}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-2xl font-sans font-bold flex items-center gap-2">
                <span className="text-secondary">🎬</span> Movies for this state
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {moodData.movies.map((movie, i) => (
                  <Card key={i} className="glass-card overflow-hidden group cursor-pointer border-border hover:border-secondary/50 transition-colors" onClick={() => setActiveVideo(movie.videoId)}>
                    <div className="relative aspect-video">
                      <img src={`https://img.youtube.com/vi/${movie.videoId}/mqdefault.jpg`} alt={movie.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 group-hover:brightness-110" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Play className="w-12 h-12 text-white fill-white" />
                      </div>
                    </div>
                    <CardContent className="p-3">
                      <p className="font-sans text-lg font-bold">{movie.title}</p>
                      <p className="font-mono text-xs text-muted-foreground mt-1">{movie.tag}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </div>

        </div>

        {/* Video Modal */}
        <AnimatePresence>
          {activeVideo && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center p-4"
            >
              <div className="relative w-full max-w-5xl aspect-video bg-black rounded-xl overflow-hidden shadow-2xl">
                <button 
                  className="absolute top-4 right-4 z-10 w-10 h-10 bg-black/50 text-white rounded-full flex items-center justify-center hover:bg-white hover:text-black transition-colors"
                  onClick={() => setActiveVideo(null)}
                >
                  <X className="w-6 h-6" />
                </button>
                <iframe 
                  src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`} 
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                  allowFullScreen 
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  const q = QUESTIONS[currentStep];
  if (!q) return null;

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col items-center justify-center p-4 relative pb-24">
      {/* Progress bar */}
      <div className="absolute top-0 left-0 w-full h-2 bg-muted">
        <motion.div 
          className="h-full bg-gradient-to-r from-primary to-secondary"
          initial={{ width: 0 }}
          animate={{ width: `${(currentStep / QUESTIONS.length) * 100}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>

      <div className="max-w-3xl w-full">
        <div className="text-center mb-12">
          <p className="section-label mb-4">Question {currentStep + 1} of {QUESTIONS.length}</p>
          <h2 className="text-3xl md:text-5xl font-sans font-bold">{q.text}</h2>
        </div>

        <AnimatePresence mode="wait">
          <motion.div 
            key={currentStep}
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -50, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${isAnswering ? "pointer-events-none" : ""}`}
          >
            {q.options.map((opt) => (
              <button
                key={opt.id}
                onClick={() => handleAnswer(opt.value)}
                className="glass-card flex flex-col items-center justify-center p-8 rounded-2xl border transition-all hover:scale-[1.02] hover:border-primary active:scale-95 group h-48"
              >
                <span className="text-6xl mb-4 group-hover:scale-110 transition-transform">{opt.emoji}</span>
                <span className="font-sans font-bold text-lg">{opt.text}</span>
              </button>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
