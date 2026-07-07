/**
 * AudioPlayer.tsx — Custom audio player with waveform visualization.
 *
 * Minimal, elegant inline player for voice responses.
 */

import { useState, useRef, useEffect, useCallback } from "react";

interface AudioPlayerProps {
  src: string;
  compact?: boolean;
  autoPlay?: boolean;
}

export default function AudioPlayer({ src, compact = false, autoPlay = false }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);

  // Draw waveform visualization
  const drawWaveform = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    const barCount = compact ? 20 : 35;
    const barWidth = w / barCount - 2;
    const maxBarHeight = h * 0.8;

    for (let i = 0; i < barCount; i++) {
      const x = i * (barWidth + 2) + 1;
      // Generate a pseudo-random but consistent pattern per bar
      const seed = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const baseHeight = (seed - Math.floor(seed)) * 0.6 + 0.2;

      let barHeight: number;
      if (isPlaying) {
        // Animated: add oscillation
        const time = Date.now() / 1000;
        const oscillation =
          Math.sin(time * 3 + i * 0.5) * 0.3 +
          Math.sin(time * 5 + i * 0.8) * 0.15;
        barHeight = (baseHeight + oscillation) * maxBarHeight;
      } else {
        barHeight = baseHeight * maxBarHeight * 0.5;
      }

      barHeight = Math.max(3, Math.min(barHeight, maxBarHeight));

      const y = (h - barHeight) / 2;

      // Color: played portion is amber, unplayed is dim
      const barProgress = i / barCount;
      if (barProgress <= progress) {
        ctx.fillStyle = "rgba(245, 158, 11, 0.85)";
      } else {
        ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      }

      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, 1.5);
      ctx.fill();
    }

    if (isPlaying) {
      animationRef.current = requestAnimationFrame(drawWaveform);
    }
  }, [isPlaying, progress, compact]);

  // Redraw on state changes
  useEffect(() => {
    drawWaveform();
    return () => cancelAnimationFrame(animationRef.current);
  }, [drawWaveform]);

  // Audio event handlers
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      setProgress(audio.duration ? audio.currentTime / audio.duration : 0);
    };

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleEnded = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("play", handlePlay);
    audio.addEventListener("pause", handlePause);

    return () => {
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("pause", handlePause);
    };
  }, []);

  useEffect(() => {
    if (autoPlay && audioRef.current) {
      audioRef.current.play().then(() => setIsPlaying(true)).catch((e) => console.log("Auto-play blocked:", e));
    }
  }, [autoPlay]);

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      await audio.play();
      setIsPlaying(true);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio || !duration) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const seekProgress = clickX / rect.width;
    audio.currentTime = seekProgress * duration;
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div
      className={`flex items-center gap-3 ${
        compact ? "py-1" : "py-2 px-3"
      } rounded-xl`}
      style={{
        background: compact ? "transparent" : "rgba(15, 23, 42, 0.5)",
      }}
    >
      <audio ref={audioRef} src={src} preload="metadata" />

      {/* Play/Pause button */}
      <button
        onClick={togglePlay}
        className="flex-shrink-0 flex items-center justify-center rounded-full transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
        style={{
          width: compact ? 32 : 38,
          height: compact ? 32 : 38,
          background: isPlaying
            ? "rgba(245, 158, 11, 0.2)"
            : "rgba(245, 158, 11, 0.12)",
          border: "1px solid rgba(245, 158, 11, 0.3)",
        }}
        aria-label={isPlaying ? "Pause" : "Play"}
        id="audio-play-btn"
      >
        {isPlaying ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <rect x="2" y="1" width="3.5" height="12" rx="1" fill="#f59e0b" />
            <rect x="8.5" y="1" width="3.5" height="12" rx="1" fill="#f59e0b" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M3 1.5L12 7L3 12.5V1.5Z" fill="#f59e0b" />
          </svg>
        )}
      </button>

      {/* Waveform */}
      <canvas
        ref={canvasRef}
        width={compact ? 120 : 200}
        height={32}
        className="cursor-pointer flex-1"
        onClick={handleCanvasClick}
        style={{ maxWidth: compact ? 120 : 200 }}
      />

      {/* Time */}
      <span
        className="text-xs tabular-nums flex-shrink-0"
        style={{ color: "var(--color-soul-text-muted)", minWidth: "3.5em" }}
      >
        {formatTime(currentTime)}/{formatTime(duration)}
      </span>
    </div>
  );
}
