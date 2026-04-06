import { Moon, Sun, Volume2, VolumeX } from "lucide-react";
import { useTheme } from "@/hooks/use-theme";
import { useSound } from "@/hooks/use-sound";

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound } = useSound();

  return (
    <div className="fixed top-6 right-6 flex items-center gap-3 z-50">
      <button
        onClick={toggleSound}
        className="w-12 h-12 flex items-center justify-center rounded-full bg-card border border-border shadow-sm transition-all hover:scale-105 active:scale-95"
        aria-label="Toggle sound"
      >
        {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-muted-foreground" />}
      </button>

      <button
        onClick={toggleTheme}
        className="w-16 h-8 rounded-full bg-card border border-border relative flex items-center p-1 transition-all hover:scale-105 active:scale-95 shadow-sm"
        aria-label="Toggle theme"
      >
        <div 
          className="absolute w-6 h-6 rounded-full bg-primary flex items-center justify-center transition-all duration-300 ease-in-out"
          style={{ transform: theme === "dark" ? "translateX(30px)" : "translateX(0)" }}
        >
          {theme === "dark" ? <Moon className="w-3.5 h-3.5 text-white" /> : <Sun className="w-3.5 h-3.5 text-white" />}
        </div>
      </button>
    </div>
  );
}
