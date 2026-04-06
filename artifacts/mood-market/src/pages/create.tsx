import { useState, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import QRCode from "qrcode";
import { motion } from "framer-motion";
import { useCreateRoom, CreateRoomBodyType } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Copy, ArrowRight, Share2 } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(50),
  type: z.enum(["Office", "College", "Event"]),
});

export default function CreateRoom() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createRoomMutation = useCreateRoom();
  
  const [createdRoom, setCreatedRoom] = useState<{ id: string; name: string } | null>(null);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      type: "Office",
    },
  });

  const onSubmit = (values: z.infer<typeof formSchema>) => {
    createRoomMutation.mutate(
      { data: { name: values.name, type: values.type as CreateRoomBodyType } },
      {
        onSuccess: (data) => {
          localStorage.setItem(`mm_admin_${data.roomId}`, "true");
          setCreatedRoom({ id: data.roomId, name: data.name });
          
          // Generate QR code
          const joinUrl = `${window.location.origin}${import.meta.env.BASE_URL}room/${data.roomId}/submit`;
          QRCode.toDataURL(joinUrl, {
            color: { dark: "#e8e8f0", light: "#0a0a0f" },
            margin: 2
          }).then(setQrCodeUrl);
        },
        onError: () => {
          toast({
            title: "Failed to create room",
            description: "Please try again later.",
            variant: "destructive",
          });
        }
      }
    );
  };

  const copyToClipboard = (text: string, type: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied!",
      description: `${type} copied to clipboard.`,
    });
  };

  if (createdRoom) {
    const joinUrl = `${window.location.origin}${import.meta.env.BASE_URL}room/${createdRoom.id}/submit`;
    
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6">
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="w-full max-w-md z-10">
          <Card className="glass-card border-primary/20">
            <CardHeader className="text-center pb-2">
              <div className="w-12 h-12 rounded-full bg-primary/20 flex items-center justify-center mx-auto mb-4">
                <Share2 className="w-6 h-6 text-primary" />
              </div>
              <CardTitle className="text-3xl font-sans" data-testid="text-room-name">{createdRoom.name}</CardTitle>
              <CardDescription className="text-lg font-mono">Market created successfully</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 pt-4">
              <div className="flex flex-col items-center justify-center space-y-4 p-6 bg-background/50 rounded-lg border border-border">
                <span className="text-sm text-muted-foreground uppercase tracking-wider font-bold font-mono">Market Code</span>
                <div className="text-5xl font-mono font-bold tracking-widest text-primary" data-testid="text-room-id">
                  {createdRoom.id}
                </div>
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => copyToClipboard(createdRoom.id, "Market code")}
                  className="mt-2 font-mono"
                  data-testid="btn-copy-code"
                >
                  <Copy className="w-4 h-4 mr-2" /> Copy Code
                </Button>
              </div>

              {qrCodeUrl && (
                <div className="flex flex-col items-center space-y-3">
                  <span className="text-sm text-muted-foreground uppercase tracking-wider font-bold font-mono">Scan to join</span>
                  <div className="p-2 bg-white rounded-xl">
                    <img src={qrCodeUrl} alt="QR Code" className="w-48 h-48" data-testid="img-qrcode" />
                  </div>
                  <Button 
                    variant="link" 
                    onClick={() => copyToClipboard(joinUrl, "Join link")}
                    className="font-mono"
                    data-testid="btn-copy-link"
                  >
                    Copy Direct Link
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 pt-4">
                <Link href={`/room/${createdRoom.id}/dashboard`}>
                  <Button className="w-full font-mono" variant="outline" data-testid="link-dashboard">
                    Admin Dashboard
                  </Button>
                </Link>
                <Link href={`/room/${createdRoom.id}/submit`}>
                  <Button className="w-full bg-primary hover:bg-primary/90 text-white font-mono" data-testid="link-submit">
                    Join Market <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] flex items-center justify-center p-6 relative">
      <Link href="/" className="absolute top-6 left-6 text-muted-foreground hover:text-foreground flex items-center font-mono uppercase text-sm tracking-wider font-bold z-10">
        ← Back
      </Link>
      
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md z-10">
        <div className="mb-8 text-center">
          <h1 className="text-4xl font-bold font-sans mb-2">Create Market</h1>
          <p className="text-muted-foreground font-mono">Start a new market for emotions.</p>
        </div>

        <Card className="glass-card border-border">
          <CardContent className="pt-6">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono uppercase text-xs tracking-wider">Market Name</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g. Engineering Team Sync" 
                          className="h-12 bg-background/50 border-border focus-visible:ring-primary font-mono" 
                          data-testid="input-room-name"
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="font-mono uppercase text-xs tracking-wider">Market Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger className="h-12 bg-background/50 border-border font-mono" data-testid="select-room-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Office" className="font-mono">Office / Team</SelectItem>
                          <SelectItem value="College" className="font-mono">College / Class</SelectItem>
                          <SelectItem value="Event" className="font-mono">Event / Gathering</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <Button 
                  type="submit" 
                  className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-white rounded-none font-sans"
                  disabled={createRoomMutation.isPending}
                  data-testid="btn-create-submit"
                >
                  {createRoomMutation.isPending ? "Opening Market..." : "Open Market"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

