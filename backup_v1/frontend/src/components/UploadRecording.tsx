/**
 * UploadRecording.tsx — Onboarding screen for uploading audio recordings.
 *
 * Features:
 * - Drag-and-drop file upload with animated dropzone
 * - Person name input
 * - Processing status with animated progress steps
 * - Transitions to chat view on completion
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { uploadRecording, getStatus } from "../api/client";
import type { StatusResponse } from "../types";

interface UploadRecordingProps {
  onComplete: (personName: string) => void;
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

export default function UploadRecording({ onComplete }: UploadRecordingProps) {
  const [personName, setPersonName] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<StatusResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [selectedVoiceFile, setSelectedVoiceFile] = useState<File | null>(null);
  const [isVoiceDragging, setIsVoiceDragging] = useState(false);
  const voiceInputRef = useRef<HTMLInputElement>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<number | null>(null);

  // Poll for status during processing
  useEffect(() => {
    if (!isProcessing) return;

    const poll = async () => {
      try {
        const status = await getStatus();
        setCurrentStatus(status);

        if (status.state === "ready") {
          setIsProcessing(false);
          if (pollRef.current) clearInterval(pollRef.current);
          // Small delay for the user to see "complete" state
          setTimeout(() => {
            onComplete(personName || "Loved One");
          }, 1500);
        } else if (status.state === "error") {
          setIsProcessing(false);
          setError(status.error || "Processing failed");
          if (pollRef.current) clearInterval(pollRef.current);
        }
      } catch {
        // Silently retry — backend might not be ready yet
      }
    };

    pollRef.current = window.setInterval(poll, 2000);
    poll(); // Initial check

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isProcessing, onComplete, personName]);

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
      await uploadRecording(selectedFile, personName || "Loved One", selectedVoiceFile);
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
    return PROCESSING_STEPS.findIndex((s) => s.key === currentStatus.state);
  };

  // --- Processing view ---
  if (isProcessing) {
    const step = getCurrentStep();
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div
          className="w-full max-w-lg glass rounded-3xl p-8 animate-scale-in"
          style={{ border: "1px solid var(--color-soul-border)" }}
        >
          {/* Header */}
          <div className="text-center mb-8">
            <div
              className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 animate-pulse-glow"
              style={{
                background:
                  "linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(139, 92, 246, 0.15))",
                border: "1px solid rgba(245, 158, 11, 0.25)",
              }}
            >
              <span className="text-2xl">
                {step >= 0 ? PROCESSING_STEPS[step].icon : "⏳"}
              </span>
            </div>
            <h2
              className="text-xl font-semibold mb-1"
              style={{
                fontFamily: "var(--font-family-heading)",
                color: "var(--color-soul-text)",
              }}
            >
              Preserving Memories
            </h2>
            <p
              className="text-sm"
              style={{ color: "var(--color-soul-text-secondary)" }}
            >
              {step >= 0
                ? PROCESSING_STEPS[step].description
                : "Starting..."}
            </p>
          </div>

          {/* Progress steps */}
          <div className="space-y-4">
            {PROCESSING_STEPS.map((s, i) => {
              const isActive = i === step;
              const isComplete = i < step || currentStatus?.state === "ready";
              return (
                <div
                  key={s.key}
                  className="flex items-center gap-3 transition-all duration-500"
                  style={{
                    opacity: isComplete ? 1 : isActive ? 1 : 0.35,
                  }}
                >
                  {/* Step indicator */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-300"
                    style={{
                      background: isComplete
                        ? "rgba(16, 185, 129, 0.2)"
                        : isActive
                        ? "rgba(245, 158, 11, 0.2)"
                        : "rgba(100, 116, 139, 0.1)",
                      border: `1.5px solid ${
                        isComplete
                          ? "rgba(16, 185, 129, 0.5)"
                          : isActive
                          ? "rgba(245, 158, 11, 0.5)"
                          : "rgba(100, 116, 139, 0.2)"
                      }`,
                    }}
                  >
                    {isComplete ? (
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 14 14"
                        fill="none"
                      >
                        <path
                          d="M3 7L6 10L11 4"
                          stroke="#10b981"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : isActive ? (
                      <div
                        className="w-2.5 h-2.5 rounded-full animate-pulse"
                        style={{
                          background: "var(--color-soul-amber)",
                        }}
                      />
                    ) : (
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ background: "rgba(100, 116, 139, 0.3)" }}
                      />
                    )}
                  </div>

                  {/* Step text */}
                  <div>
                    <p
                      className="text-sm font-medium"
                      style={{
                        color: isComplete
                          ? "var(--color-soul-emerald)"
                          : isActive
                          ? "var(--color-soul-text)"
                          : "var(--color-soul-text-muted)",
                      }}
                    >
                      {s.label}
                    </p>
                  </div>

                  {/* Active spinner */}
                  {isActive && (
                    <div className="ml-auto">
                      <svg
                        className="animate-spin-slow w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="rgba(245, 158, 11, 0.2)"
                          strokeWidth="3"
                        />
                        <path
                          d="M12 2a10 10 0 0 1 10 10"
                          stroke="var(--color-soul-amber)"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Memory count */}
          {currentStatus && currentStatus.memory_count > 0 && (
            <div
              className="mt-6 text-center text-sm animate-fade-in"
              style={{ color: "var(--color-soul-amber)" }}
            >
              {currentStatus.memory_count} memories captured
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- Upload view ---
  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-lg animate-fade-in">
        {/* Header */}
        <div className="text-center mb-8">
          <div
            className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-5 animate-float"
            style={{
              background:
                "linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(139, 92, 246, 0.12))",
              border: "1px solid rgba(245, 158, 11, 0.2)",
            }}
          >
            <span className="text-4xl">🕊️</span>
          </div>
          <h1
            className="text-3xl font-bold mb-2 text-gradient"
            style={{ fontFamily: "var(--font-family-heading)" }}
          >
            Digital Soul
          </h1>
          <p
            className="text-base max-w-sm mx-auto"
            style={{ color: "var(--color-soul-text-secondary)" }}
          >
            Preserve the voice, stories, and wisdom of someone you love. Upload
            a recorded conversation to begin.
          </p>
        </div>

        {/* Upload card */}
        <div
          className="glass rounded-3xl p-6"
          style={{ border: "1px solid var(--color-soul-border)" }}
        >
          {/* Person name */}
          <div className="mb-5">
            <label
              htmlFor="person-name"
              className="block text-sm font-medium mb-2"
              style={{ color: "var(--color-soul-text-secondary)" }}
            >
              Their name
            </label>
            <input
              id="person-name"
              type="text"
              placeholder="e.g. Grandma Rose"
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl text-sm focus-ring transition-colors"
              style={{
                background: "rgba(15, 23, 42, 0.6)",
                border: "1px solid var(--color-soul-border)",
                color: "var(--color-soul-text)",
                outline: "none",
              }}
            />
          </div>

          {/* Drop zone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="relative cursor-pointer rounded-2xl p-8 text-center transition-all duration-300"
            style={{
              background: isDragging
                ? "rgba(245, 158, 11, 0.08)"
                : "rgba(15, 23, 42, 0.4)",
              border: `2px dashed ${
                isDragging
                  ? "rgba(245, 158, 11, 0.5)"
                  : selectedFile
                  ? "rgba(16, 185, 129, 0.4)"
                  : "rgba(148, 163, 184, 0.15)"
              }`,
              transform: isDragging ? "scale(1.01)" : "scale(1)",
            }}
            id="upload-dropzone"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*,video/mp4,video/webm"
              onChange={handleFileSelect}
              className="hidden"
              id="file-input"
            />

            {selectedFile ? (
              <div className="animate-scale-in">
                <div
                  className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center"
                  style={{
                    background: "rgba(16, 185, 129, 0.15)",
                    border: "1px solid rgba(16, 185, 129, 0.3)",
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
                      stroke="#10b981"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p
                  className="text-sm font-medium mb-1"
                  style={{ color: "var(--color-soul-text)" }}
                >
                  {selectedFile.name}
                </p>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-soul-text-muted)" }}
                >
                  {formatFileSize(selectedFile.size)} · Click to change
                </p>
              </div>
            ) : (
              <>
                <div
                  className="w-12 h-12 rounded-xl mx-auto mb-3 flex items-center justify-center"
                  style={{
                    background: "rgba(245, 158, 11, 0.1)",
                    border: "1px solid rgba(245, 158, 11, 0.2)",
                  }}
                >
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M12 16V8M12 8L9 11M12 8L15 11M21 15V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V15"
                      stroke="#f59e0b"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <p
                  className="text-sm font-medium mb-1"
                  style={{ color: "var(--color-soul-text)" }}
                >
                  Drop audio recording here
                </p>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-soul-text-muted)" }}
                >
                  or click to browse · WAV, MP3, M4A, OGG
                </p>
              </>
            )}
          </div>

          {/* Voice Sample Drop zone */}
          <div className="mt-5">
            <label
              className="block text-sm font-medium mb-2"
              style={{ color: "var(--color-soul-text-secondary)" }}
            >
              Voice Sample (Optional but Recommended)
            </label>
            <p className="text-xs mb-3" style={{ color: "var(--color-soul-text-muted)" }}>
              Upload a clear 10-15s clip of just them speaking. This dramatically improves voice cloning quality.
            </p>
            <div
              onDragOver={handleVoiceDragOver}
              onDragLeave={handleVoiceDragLeave}
              onDrop={handleVoiceDrop}
              onClick={() => voiceInputRef.current?.click()}
              className="relative cursor-pointer rounded-2xl p-5 text-center transition-all duration-300"
              style={{
                background: isVoiceDragging
                  ? "rgba(139, 92, 246, 0.08)"
                  : "rgba(15, 23, 42, 0.4)",
                border: `2px dashed ${
                  isVoiceDragging
                    ? "rgba(139, 92, 246, 0.5)"
                    : selectedVoiceFile
                    ? "rgba(16, 185, 129, 0.4)"
                    : "rgba(148, 163, 184, 0.15)"
                }`,
                transform: isVoiceDragging ? "scale(1.01)" : "scale(1)",
              }}
            >
              <input
                ref={voiceInputRef}
                type="file"
                accept="audio/*"
                onChange={handleVoiceFileSelect}
                className="hidden"
              />
              {selectedVoiceFile ? (
                <div className="animate-scale-in">
                  <p className="text-sm font-medium mb-1" style={{ color: "var(--color-soul-text)" }}>
                    ✓ {selectedVoiceFile.name}
                  </p>
                  <p className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>
                    {formatFileSize(selectedVoiceFile.size)} · Click to change
                  </p>
                </div>
              ) : (
                <p className="text-sm font-medium text-center" style={{ color: "var(--color-soul-text-muted)" }}>
                  Drop dedicated voice sample here or click to browse
                </p>
              )}
            </div>
          </div>

          {/* Error message */}
          {error && (
            <div
              className="mt-4 px-4 py-3 rounded-xl text-sm animate-slide-down"
              style={{
                background: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.25)",
                color: "#fca5a5",
              }}
            >
              {error}
            </div>
          )}

          {/* Upload button */}
          <button
            onClick={handleUpload}
            disabled={!selectedFile}
            className="w-full mt-5 py-3.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
            style={{
              background: selectedFile
                ? "linear-gradient(135deg, var(--color-soul-amber), #d97706)"
                : "rgba(100, 116, 139, 0.15)",
              color: selectedFile
                ? "#0f172a"
                : "var(--color-soul-text-muted)",
              opacity: selectedFile ? 1 : 0.6,
              transform: selectedFile ? "none" : "none",
              border: "none",
            }}
            onMouseOver={(e) => {
              if (selectedFile)
                (e.target as HTMLElement).style.transform = "translateY(-1px)";
            }}
            onMouseOut={(e) => {
              (e.target as HTMLElement).style.transform = "none";
            }}
            id="upload-btn"
          >
            {selectedFile ? "Begin Preservation" : "Select a recording first"}
          </button>
        </div>

        {/* Footer note */}
        <p
          className="text-center text-xs mt-6 max-w-xs mx-auto"
          style={{ color: "var(--color-soul-text-muted)" }}
        >
          Your recording is processed locally and never leaves your machine
          (except two AI calls to generate memory structure and responses).
        </p>
      </div>
    </div>
  );
}
