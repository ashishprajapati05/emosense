import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useSession } from "@/hooks/use-session";
import Home from "@/pages/home";
import CreateRoom from "@/pages/create";
import JoinRoom from "@/pages/join";
import SubmitMood from "@/pages/submit";
import Dashboard from "@/pages/dashboard";
import Quiz from "@/pages/quiz";
import Exchange from "@/pages/exchange";
import Wall from "@/pages/wall";
import NotFound from "@/pages/not-found";
import { ThemeToggle } from "@/components/theme-toggle";
import { NavBar } from "@/components/nav-bar";

const queryClient = new QueryClient();

function Router() {
  useSession(); // initialize session on app load
  const [location] = useLocation();

  const showNavBar = location.startsWith("/room/") || location === "/quiz";
  
  return (
    <>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/create" component={CreateRoom} />
        <Route path="/join" component={JoinRoom} />
        <Route path="/quiz" component={Quiz} />
        <Route path="/room/:roomId/submit" component={SubmitMood} />
        <Route path="/room/:roomId/dashboard" component={Dashboard} />
        <Route path="/room/:roomId/exchange" component={Exchange} />
        <Route path="/room/:roomId/wall" component={Wall} />
        <Route component={NotFound} />
      </Switch>
      {showNavBar && <NavBar />}
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="min-h-[100dvh] bg-background text-foreground selection:bg-primary/30 relative">
            <div className="blob w-96 h-96 bg-primary/20 top-[10%] left-[10%]" />
            <div className="blob w-96 h-96 bg-secondary/20 bottom-[10%] right-[10%] animation-delay-2000" />
            <ThemeToggle />
            <Router />
          </div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
