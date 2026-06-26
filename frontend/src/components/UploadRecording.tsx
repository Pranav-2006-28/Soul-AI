/**
 * UploadRecording.tsx — Onboarding screen for uploading audio recordings.
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { uploadRecording, getStatus, getVoiceStatus } from "../api/client";
import type { StatusResponse, VoiceStatusResponse } from "../types";

interface UploadRecordingProps {
  onComplete: (personId: string, personName: string) => void;
  onCancel?: () => void;
}

const PROCESSING_STEPS = [
  {
    key: "transcribing",
    label: "Transcribing conversation",
    description: "Listening to the recording and converting speech to text...",
    icon: "🎙️",
  },
  {
    key: "chunking",
    label: "Extracting memories",
    description: "Identifying distinct stories, memories, and wisdom...",
    icon: "✨",
  },
  {
    key: "embedding",
    label: "Building memory map",
    description: "Creating connections between memories for retrieval...",
    icon: "🧠",
  },
  {
    key: "extracting_voice",
    label: "Preparing voice",
    description: "Capturing their unique voice for response generation...",
    icon: "🔊",
  },
];

export default function UploadRecording({ onComplete, onCancel }: UploadRecordingProps) {
  const [personName, setPersonName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activePersonId, setActivePersonId] = useState<string | null>(null);

  const [selectedVoiceFile, setSelectedVoiceFile] = useState<File | null>(null);
  const [isVoiceDragging, setIsVoiceDragging] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<VoiceStatusResponse | null>(null);
  const voiceInputRef = useRef<HTMLInputElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<number | null>(null);

  // Load voice engine status on mount
  useEffect(() => {
    getVoiceStatus()
      .then(setVoiceEngine)
      .catch(() => { /* Non-critical */ });
  }, []);

  // Poll for status during processing
  useEffect(() => {
    if (!isProcessing || !activePersonId) return;

    const poll = async () => {
      try {
        const status = await getStatus(activePersonId);
        setCurrentStatus(status);

        if (status.status === "ready") {
          setIsProcessing(false);
          if (pollRef.current) clearInterval(pollRef.current);
          setTimeout(() => {
            onComplete(activePersonId, personName || "Loved One");
          }, 1500);
        } else if (status.status === "error") {
          setIsProcessing(false);
          setError(status.error || "Processing failed");
          if (pollRef.current) clearInterval(pollRef.current);
        }
      } catch {
        // Silently retry
      }
    };

    pollRef.current = window.setInterval(poll, 2000);
    poll(); // Initial check

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isProcessing, activePersonId, onComplete, personName]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
    }
  };

  const handleVoiceDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsVoiceDragging(true);
  }, []);

  const handleVoiceDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsVoiceDragging(false);
  }, []);

  const handleVoiceDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsVoiceDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      setSelectedVoiceFile(file);
      setError(null);
    }
  }, []);

  const handleVoiceFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedVoiceFile(file);
      setError(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setError(null);

    try {
      const result = await uploadRecording(selectedFile, personName || "Loved One", selectedVoiceFile);
      setActivePersonId(result.person_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
      setIsProcessing(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getCurrentStep = () => {
    if (!currentStatus) return -1;
    return PROCESSING_STEPS.findIndex((s) => s.key === currentStatus.status);
  };

  if (isProcessing) {
    const step = getCurrentStep();
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-lg glass rounded-3xl p-8 animate-scale-in" style={{ border: "1px solid var(--color-soul-border)" }}>
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 animate-pulse-glow" style={{ background: "linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(139, 92, 246, 0.15))", border: "1px solid rgba(245, 158, 11, 0.25)" }}>
              <span className="text-2xl">{step >= 0 ? PROCESSING_STEPS[step].icon : "⏳"}</span>
            </div>
            <h2 className="text-xl font-semibold mb-1" style={{ fontFamily: "var(--font-family-heading)", color: "var(--color-soul-text)" }}>
              Preserving Memories
            </h2>
            <p className="text-sm" style={{ color: "var(--color-soul-text-secondary)" }}>
              {step >= 0 ? PROCESSING_STEPS[step].description : "Starting..."}
            </p>
          </div>

          <div className="space-y-4">
            {PROCESSING_STEPS.map((s, i) => {
              const isActive = i === step;
              const isComplete = i < step || currentStatus?.status === "ready";
              return (
                <div key={s.key} className="flex items-center gap-3 transition-all duration-500" style={{ opacity: isComplete ? 1 : isActive ? 1 : 0.35 }}>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300" style={{ background: isComplete ? "rgba(16, 185, 129, 0.2)" : isActive ? "rgba(245, 158, 11, 0.2)" : "rgba(100, 116, 139, 0.1)", border: `1.5px solid ${isComplete ? "rgba(16, 185, 129, 0.5)" : isActive ? "rgba(245, 158, 11, 0.5)" : "rgba(100, 116, 139, 0.2)"}` }}>
                    {isComplete ? (
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                        <path d="M3 7L6 10L11 4" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : isActive ? (
                      <div className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: "var(--color-soul-amber)" }} />
                    ) : (
                      <div className="w-2 h-2 rounded-full" style={{ background: "rgba(100, 116, 139, 0.3)" }} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: isComplete ? "var(--color-soul-emerald)" : isActive ? "var(--color-soul-text)" : "var(--color-soul-text-muted)" }}>
                      {s.label}
                    </p>
                  </div>
                  {isActive && (
                    <div className="ml-auto">
                      <svg className="animate-spin-slow w-4 h-4" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="rgba(245, 158, 11, 0.2)" strokeWidth="3" />
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="var(--color-soul-amber)" strokeWidth="3" strokeLinecap="round" />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 relative overflow-hidden" style={{ background: "radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.15), transparent 60%), radial-gradient(circle at 100% 100%, rgba(245, 158, 11, 0.1), transparent 50%)" }}>
      {onCancel && (
        <button onClick={onCancel} className="absolute top-6 left-6 px-4 py-2 rounded-lg text-sm transition-colors hover:bg-white/5 text-white/70">
          ← Back to Gallery
        </button>
      )}
      <div className="w-full max-w-lg animate-slide-up z-10 relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-5 animate-float" style={{ background: "linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(139, 92, 246, 0.15))", boxShadow: "0 0 40px rgba(139, 92, 246, 0.2)", border: "1px solid rgba(255, 255, 255, 0.1)" }}>
            <span className="text-4xl">✨</span>
          </div>
          <h1 className="text-4xl font-bold mb-3 text-gradient tracking-tight" style={{ fontFamily: "var(--font-family-heading)" }}>
            Digital Soul
          </h1>
          <p className="text-base max-w-sm mx-auto" style={{ color: "var(--color-soul-text-secondary)" }}>
            Preserve the voice, stories, and wisdom of someone you love. Upload a recorded conversation to begin.
          </p>
        </div>

        <div className="glass rounded-3xl p-7 relative overflow-hidden" style={{ border: "1px solid rgba(255, 255, 255, 0.08)", boxShadow: "0 20px 40px rgba(0, 0, 0, 0.4), inset 0 1px 0 rgba(255, 255, 255, 0.1)", background: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(24px)" }}>
          <div className="absolute top-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />
          {voiceEngine && (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>Voice engine:</span>
              {voiceEngine.engine === "xtts" && <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: "rgba(16, 185, 129, 0.12)", border: "1px solid rgba(16, 185, 129, 0.3)", color: "#6ee7b7" }}>🏠 XTTS-v2 (local)</span>}
              {voiceEngine.engine === "elevenlabs" && <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: "rgba(139, 92, 246, 0.12)", border: "1px solid rgba(139, 92, 246, 0.3)", color: "#a78bfa" }}>☁️ ElevenLabs</span>}
              {voiceEngine.engine === "none" && <span className="px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: "rgba(100, 116, 139, 0.1)", border: "1px solid rgba(100, 116, 139, 0.25)", color: "var(--color-soul-text-muted)" }}>📝 Text only</span>}
            </div>
          )}
          <div className="mb-5">
            <label htmlFor="person-name" className="block text-sm font-medium mb-2" style={{ color: "var(--color-soul-text-secondary)" }}>Their name</label>
            <input id="person-name" type="text" placeholder="e.g. Grandma Rose" value={personName} onChange={(e) => setPersonName(e.target.value)} className="w-full px-4 py-3 rounded-xl text-sm focus-ring transition-colors" style={{ background: "rgba(15, 23, 42, 0.6)", border: "1px solid var(--color-soul-border)", color: "var(--color-soul-text)", outline: "none" }} />
          </div>

          <div onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop} onClick={() => fileInputRef.current?.click()} className="relative cursor-pointer rounded-2xl p-8 text-center transition-all duration-300 group" style={{ background: isDragging ? "rgba(16, 185, 129, 0.05)" : "rgba(30, 41, 59, 0.4)", border: `1px solid ${isDragging ? "rgba(16, 185, 129, 0.5)" : selectedFile ? "rgba(16, 185, 129, 0.3)" : "rgba(255, 255, 255, 0.08)"}`, transform: isDragging ? "scale(1.02)" : "scale(1)", boxShadow: isDragging ? "0 0 20px rgba(16, 185, 129, 0.1)" : "none" }}>
            <input ref={fileInputRef} type="file" accept="audio/*,video/mp4,video/webm" onChange={handleFileSelect} className="hidden" />
            {selectedFile ? (
              <div className="animate-scale-in">
                <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: "rgba(16, 185, 129, 0.15)", border: "1px solid rgba(16, 185, 129, 0.3)" }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <p className="text-sm font-medium mb-1" style={{ color: "var(--color-soul-text)" }}>{selectedFile.name}</p>
                <p className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>{formatFileSize(selectedFile.size)} · Click to change</p>
              </div>
            ) : (
              <>
                <div className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center" style={{ background: "rgba(245, 158, 11, 0.1)", border: "1px solid rgba(245, 158, 11, 0.2)" }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 16V8M12 8L9 11M12 8L15 11M21 15V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V15" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <p className="text-sm font-medium mb-1" style={{ color: "var(--color-soul-text)" }}>Drop audio recording here</p>
                <p className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>or click to browse · WAV, MP3, M4A, OGG</p>
              </>
            )}
          </div>

          <div className="mt-5">
            <label className="block text-sm font-medium mb-2" style={{ color: "var(--color-soul-text-secondary)" }}>
              Voice Sample <span style={{ color: "var(--color-soul-text-muted)", fontWeight: 400 }}>(Optional)</span>
            </label>
            <p className="text-xs mb-3" style={{ color: "var(--color-soul-text-muted)" }}>
              Upload a clear 10-15s clip of just them speaking. Dramatically improves voice quality.
            </p>
            <div onDragOver={handleVoiceDragOver} onDragLeave={handleVoiceDragLeave} onDrop={handleVoiceDrop} onClick={() => voiceInputRef.current?.click()} className="relative cursor-pointer rounded-2xl p-5 text-center transition-all duration-300" style={{ background: isVoiceDragging ? "rgba(139, 92, 246, 0.08)" : "rgba(15, 23, 42, 0.4)", border: `2px dashed ${isVoiceDragging ? "rgba(139, 92, 246, 0.5)" : selectedVoiceFile ? "rgba(16, 185, 129, 0.4)" : "rgba(148, 163, 184, 0.15)"}`, transform: isVoiceDragging ? "scale(1.01)" : "scale(1)" }}>
              <input ref={voiceInputRef} type="file" accept="audio/*" onChange={handleVoiceFileSelect} className="hidden" />
              {selectedVoiceFile ? (
                <div className="animate-scale-in">
                  <p className="text-sm font-medium mb-1" style={{ color: "var(--color-soul-text)" }}>✓ {selectedVoiceFile.name}</p>
                  <p className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>{formatFileSize(selectedVoiceFile.size)} · Click to change</p>
                </div>
              ) : (
                <p className="text-sm font-medium text-center" style={{ color: "var(--color-soul-text-muted)" }}>Drop dedicated voice sample here or click to browse</p>
              )}
            </div>
          </div>

          {error && (
            <div className="mt-4 px-4 py-3 rounded-xl text-sm animate-slide-down" style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.25)", color: "#fca5a5" }}>
              {error}
            </div>
          )}

          <button onClick={handleUpload} disabled={!selectedFile} className="w-full mt-6 py-4 rounded-xl text-sm font-semibold transition-all duration-300 cursor-pointer disabled:cursor-not-allowed relative overflow-hidden group" style={{ background: selectedFile ? "linear-gradient(135deg, rgba(139, 92, 246, 0.9), rgba(245, 158, 11, 0.9))" : "rgba(30, 41, 59, 0.6)", color: selectedFile ? "#ffffff" : "var(--color-soul-text-muted)", boxShadow: selectedFile ? "0 4px 15px rgba(139, 92, 246, 0.4)" : "none", border: "1px solid rgba(255, 255, 255, 0.1)" }}>
            {selectedFile && <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent group-hover:animate-shimmer" />}
            <span className="relative z-10">{selectedFile ? "Begin Preservation ✨" : "Select a recording first"}</span>
          </button>
        </div>
        <p className="text-center text-xs mt-6 max-w-xs mx-auto" style={{ color: "var(--color-soul-text-muted)" }}>
          Your recording is processed locally and never leaves your machine.
        </p>
      </div>
    </div>
  );
}
