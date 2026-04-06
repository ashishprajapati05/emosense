import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

interface WeatherCardProps {
  positivityScore: number | undefined;
  isLoading: boolean;
}

export function WeatherCard({ positivityScore, isLoading }: WeatherCardProps) {
  const [weatherState, setWeatherState] = useState<"sunny" | "partly-cloudy" | "cloudy" | "rainy" | "stormy">("sunny");
  const [feelsLike, setFeelsLike] = useState("Warm and Energetic");
  const [emoji, setEmoji] = useState("☀️");

  useEffect(() => {
    if (positivityScore === undefined) return;

    if (positivityScore >= 70) {
      setWeatherState("sunny");
      setFeelsLike("Warm and Energetic");
      setEmoji("☀️");
    } else if (positivityScore >= 50) {
      setWeatherState("partly-cloudy");
      setFeelsLike("Mild and Motivated");
      setEmoji("🌤️");
    } else if (positivityScore >= 35) {
      setWeatherState("cloudy");
      setFeelsLike("Cool and Uncertain");
      setEmoji("🌥️");
    } else if (positivityScore >= 20) {
      setWeatherState("rainy");
      setFeelsLike("Cold and Heavy");
      setEmoji("🌧️");
    } else {
      setWeatherState("stormy");
      setFeelsLike("Stormy and Intense");
      setEmoji("⛈️");
    }
  }, [positivityScore]);

  return (
    <Card className="glass-card border-border overflow-hidden relative group">
      <CardHeader>
        <CardTitle className="section-label">TODAY'S EMOTIONAL WEATHER</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col md:flex-row items-center justify-between gap-8 pt-4 relative min-h-[160px]">
        <div className="text-center md:text-left z-10">
          {isLoading ? (
            <Skeleton className="h-8 w-48 mb-2" />
          ) : (
            <div className="flex flex-col items-center md:items-start gap-2">
              <h2 className="text-2xl md:text-3xl font-bold font-sans">
                Feels like: {feelsLike}
              </h2>
            </div>
          )}
        </div>
        <div className="relative w-32 h-32 flex items-center justify-center z-10">
          {isLoading ? (
            <Skeleton className="h-24 w-24 rounded-full" />
          ) : (
            <div className="text-7xl relative flex items-center justify-center">
              {weatherState === "sunny" && (
                <div className="animate-[sun-spin_10s_linear_infinite]">☀️</div>
              )}
              {weatherState === "partly-cloudy" && (
                <div className="relative w-24 h-24">
                  <div className="absolute inset-0 animate-[sun-spin_10s_linear_infinite] flex items-center justify-center">☀️</div>
                  <div className="absolute inset-0 animate-[cloud-drift_8s_ease-in-out_infinite] flex items-center justify-center ml-8 mt-4 text-5xl opacity-90">☁️</div>
                </div>
              )}
              {weatherState === "cloudy" && (
                <div className="animate-[cloud-drift_8s_ease-in-out_infinite]">☁️</div>
              )}
              {weatherState === "rainy" && (
                <div className="relative w-24 h-24 flex items-center justify-center flex-col">
                  <div className="animate-[cloud-drift_6s_ease-in-out_infinite] z-10">☁️</div>
                  <div className="absolute top-16 left-4 animate-[rain-fall_1s_linear_infinite] text-3xl">💧</div>
                  <div className="absolute top-16 right-4 animate-[rain-fall_1.2s_linear_infinite] text-3xl">💧</div>
                  <div className="absolute top-18 left-10 animate-[rain-fall_0.9s_linear_infinite] text-3xl">💧</div>
                </div>
              )}
              {weatherState === "stormy" && (
                <div className="relative w-24 h-24 flex items-center justify-center flex-col">
                  <div className="animate-[cloud-drift_4s_ease-in-out_infinite] text-gray-600 z-10 filter drop-shadow-md">☁️</div>
                  <div className="absolute top-16 left-6 animate-[rain-fall_0.8s_linear_infinite] text-3xl">💧</div>
                  <div className="absolute top-16 right-6 animate-[rain-fall_1s_linear_infinite] text-3xl">💧</div>
                  <div className="absolute inset-0 flex items-center justify-center text-yellow-400 animate-[lightning-flash_3s_ease-in-out_infinite] z-20 pt-8 drop-shadow-lg">⚡</div>
                </div>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
