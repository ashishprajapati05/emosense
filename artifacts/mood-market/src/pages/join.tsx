import { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useValidateRoom } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export default function JoinRoom() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [code, setCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [roomIdToValidate, setRoomIdToValidate] = useState<string | null>(null);

  const { isFetching } = useValidateRoom(roomIdToValidate || "", {
    query: {
      enabled: !!roomIdToValidate,
      retry: false,
    },
    request: {
      headers: {
        "Content-Type": "application/json"
      }
    }
  });

  const handleJoin = async () => {
    if (code.length !== 6) return;
    
    setIsJoining(true);
    try {
      const response = await fetch(`/api/rooms/${code}/validate`);
      if (response.ok) {
        localStorage.setItem("mm_last_room", code);
        setLocation(`/room/${code}/submit`);
      } else {
        toast({
          title: "Invalid Market Code",
          description: "The market code you entered doesn't exist or is inactive.",
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Connection Error",
        description: "Failed to connect to the server.",
        variant: "destructive"
      });
    } finally {
      setIsJoining(false);
    }
  };

  const isPending = isJoining || isFetching;

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6 relative">
      <Link href="/" className="absolute top-6 left-6 text-muted-foreground hover:text-foreground flex items-center font-mono uppercase text-sm tracking-wider font-bold z-10">
        ← Back
      </Link>
      
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md z-10">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-bold font-sans mb-3">Join Market</h1>
          <p className="text-muted-foreground font-mono">Enter the 6-character code to enter the trading floor.</p>
        </div>

        <Card className="bg-transparent border-none shadow-none">
          <CardContent className="pt-6 flex flex-col items-center space-y-8">
            <InputOTP 
              maxLength={6} 
              value={code} 
              onChange={(value) => setCode(value.toUpperCase())}
              disabled={isPending}
              data-testid="input-join-code"
            >
              <InputOTPGroup className="gap-2">
                {[0, 1, 2, 3, 4, 5].map((index) => (
                  <InputOTPSlot 
                    key={index} 
                    index={index} 
                    className="w-12 h-14 text-2xl font-mono border-border bg-card/50 backdrop-blur-md text-primary rounded-md transition-all shadow-sm" 
                  />
                ))}
              </InputOTPGroup>
            </InputOTP>

            <Button 
              className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-white rounded-none mt-8 font-sans"
              onClick={handleJoin}
              disabled={code.length !== 6 || isPending}
              data-testid="btn-join-submit"
            >
              {isPending ? "Connecting..." : "Enter Market"}
            </Button>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

