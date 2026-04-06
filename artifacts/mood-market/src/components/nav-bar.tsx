import { Link, useLocation, useParams } from "wouter";
import { Home, PlusCircle, Brain, TrendingUp, MessageSquare } from "lucide-react";

export function NavBar() {
  const [location] = useLocation();
  const params = useParams<{ roomId?: string }>();
  const roomId = params.roomId || localStorage.getItem("mm_last_room");

  const tabs = [
    { name: "Home", path: "/", icon: Home, exact: true },
    { name: "Submit", path: roomId ? `/room/${roomId}/submit` : "/", icon: PlusCircle },
    { name: "Quiz", path: "/quiz", icon: Brain },
    { name: "Exchange", path: roomId ? `/room/${roomId}/exchange` : "/", icon: TrendingUp },
    { name: "Wall", path: roomId ? `/room/${roomId}/wall` : "/", icon: MessageSquare },
  ];

  return (
    <div className="fixed bottom-0 left-0 w-full h-16 bg-card border-t border-border z-50 pb-[env(safe-area-inset-bottom)] flex items-center justify-around px-2">
      {tabs.map((tab) => {
        const isActive = tab.exact ? location === tab.path : location.startsWith(tab.path);
        const Icon = tab.icon;

        return (
          <Link key={tab.name} href={tab.path} className="flex-1 flex flex-col items-center justify-center h-full">
            <div 
              className={`flex flex-col items-center justify-center w-full h-full rounded-md transition-all duration-200 ${
                isActive 
                  ? "text-white" 
                  : "text-muted-foreground hover:bg-muted/50"
              }`}
              style={{
                background: isActive ? "linear-gradient(90deg, var(--color-primary), var(--color-secondary))" : "transparent"
              }}
            >
              <Icon className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-sans font-bold">{tab.name}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
