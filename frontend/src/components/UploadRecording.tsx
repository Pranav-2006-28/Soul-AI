/**
 * UploadRecording.tsx — Premium onboarding / soul creation screen.
 *
 * Fixes:
 *  - Photo preview is now properly clipped to a circle (no overflow leakage)
 *  - Clean two-column layout: photo on left, form fields on right
 *  - "Failed to fetch" now shows a friendly backend-offline message
 *  - All sections have proper spacing and visual hierarchy
 */

import { useState, useRef, useCallback, useEffect } from "react";
import { uploadRecording, getStatus, getVoiceStatus } from "../api/client";
import type { StatusResponse, VoiceStatusResponse } from "../types";

interface UploadRecordingProps {
  onComplete: (personId: string, personName: string, photoUrl?: string | null) => void;
  onCancel?: () => void;
}

const PROCESSING_STEPS = [
  { key: "transcribing",    label: "Transcribing conversation", icon: "🎙️" },
  { key: "chunking",        label: "Extracting memories",       icon: "✨" },
  { key: "embedding",       label: "Building memory map",       icon: "🧠" },
  { key: "extracting_voice",label: "Preparing voice",           icon: "🔊" },
];

export default function UploadRecording({ onComplete, onCancel }: UploadRecordingProps) {
  const [personName, setPersonName]             = useState("");
  const [nickname, setNickname]                 = useState("");
  const [relationship, setRelationship]         = useState("");
  const [selectedFile, setSelectedFile]         = useState<File | null>(null);
  const [isDragging, setIsDragging]             = useState(false);
  const [isProcessing, setIsProcessing]         = useState(false);
  const [currentStatus, setCurrentStatus]       = useState<StatusResponse | null>(null);
  const [error, setError]                       = useState<string | null>(null);
  const [activePersonId, setActivePersonId]     = useState<string | null>(null);
  const [selectedVoiceFile, setSelectedVoiceFile] = useState<File | null>(null);
  const [isVoiceDragging, setIsVoiceDragging]  = useState(false);
  const [voiceEngine, setVoiceEngine]           = useState<VoiceStatusResponse | null>(null);
  const [selectedPhotoFile, setSelectedPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl]   = useState<string | null>(null);

  const fileInputRef  = useRef<HTMLInputElement>(null);
  const voiceInputRef = useRef<HTMLInputElement>(null);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const pollRef       = useRef<number | null>(null);

  useEffect(() => {
    getVoiceStatus().then(setVoiceEngine).catch(() => {});
  }, []);

  // Poll for backend processing status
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
            onComplete(activePersonId, personName || "Loved One", photoPreviewUrl);
          }, 1200);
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
    poll();
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [isProcessing, activePersonId, onComplete, personName, photoPreviewUrl]);

  const handleDragOver  = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsDragging(false); }, []);
  const handleDrop      = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) { setSelectedFile(f); setError(null); }
  }, []);

  const handleVoiceDragOver  = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsVoiceDragging(true); }, []);
  const handleVoiceDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); setIsVoiceDragging(false); }, []);
  const handleVoiceDrop      = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setIsVoiceDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) { setSelectedVoiceFile(f); setError(null); }
  }, []);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { setSelectedPhotoFile(f); setPhotoPreviewUrl(URL.createObjectURL(f)); setError(null); }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsProcessing(true);
    setError(null);
    try {
      const result = await uploadRecording(selectedFile, personName || "Loved One", selectedVoiceFile, selectedPhotoFile, nickname, relationship);
      setActivePersonId(result.person_id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      const isFetch = msg.toLowerCase().includes("fetch") || msg.toLowerCase().includes("network");
      setError(isFetch
        ? "Cannot connect to the backend server. Please make sure it is running on port 8000."
        : msg);
      setIsProcessing(false);
    }
  };

  const fmt = (b: number) => b < 1024 * 1024 ? `${(b / 1024).toFixed(1)} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`;

  // ── Processing Screen ──────────────────────────────────────────────
  if (isProcessing) {
    const stepIdx = PROCESSING_STEPS.findIndex(s => s.key === currentStatus?.status);
    return (
      <div className="upload-root">
        <div className="upload-processing-card">
          <div className="upload-processing-icon animate-pulse-glow">
            <span style={{ fontSize: "1.75rem" }}>
              {stepIdx >= 0 ? PROCESSING_STEPS[stepIdx].icon : "⏳"}
            </span>
          </div>
          <h2 className="upload-processing-title">Preserving Memories…</h2>
          <p className="upload-processing-sub">
            {stepIdx >= 0 ? PROCESSING_STEPS[stepIdx].label : "Starting up…"}
          </p>

          <div className="upload-steps">
            {PROCESSING_STEPS.map((s, i) => {
              const isActive   = i === stepIdx;
              const isComplete = i < stepIdx || currentStatus?.status === "ready";
              return (
                <div
                  key={s.key}
                  className="upload-step"
                  style={{ opacity: isComplete ? 1 : isActive ? 1 : 0.3 }}
                >
                  <div className={`upload-step-dot ${isComplete ? "step-done" : isActive ? "step-active" : "step-idle"}`}>
                    {isComplete ? (
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path d="M2.5 6L5 8.5L9.5 3.5" stroke="#10b981" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : isActive ? (
                      <div className="animate-pulse" style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--amber)" }} />
                    ) : null}
                  </div>
                  <span className={`upload-step-label ${isComplete ? "step-label-done" : isActive ? "step-label-active" : "step-label-idle"}`}>
                    {s.icon} {s.label}
                  </span>
                  {isActive && (
                    <div className="ml-auto">
                      <div className="spinner" />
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

  // ── Upload Form ────────────────────────────────────────────────────
  return (
    <div className="upload-root">
      {/* Back button */}
      {onCancel && (
        <button onClick={onCancel} className="upload-back-btn">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back to Gallery
        </button>
      )}

      <div className="upload-inner">
        {/* Page header */}
        <div className="upload-header">
          <div className="upload-logo animate-float">✨</div>
          <h1 className="upload-title">New Soul</h1>
          <p className="upload-subtitle">
            Upload a recorded conversation to preserve their voice, stories, and wisdom.
          </p>
        </div>

        {/* Card */}
        <div className="upload-card">
          {/* Top gradient accent */}
          <div className="upload-card-shine" />

          {/* Voice engine badge */}
          {voiceEngine && voiceEngine.engine !== "none" && (
            <div className="upload-engine-badge">
              {voiceEngine.engine === "xtts"
                ? <><span className="badge-dot badge-dot-green" /> XTTS-v2 Local</>
                : <><span className="badge-dot badge-dot-purple" /> ElevenLabs</>
              }
            </div>
          )}

          {/* Photo + Name row */}
          <div className="upload-identity-row">
            {/* Circular photo picker */}
            <div
              className="upload-photo-picker"
              onClick={() => photoInputRef.current?.click()}
              title="Upload photo"
            >
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelect}
                style={{ display: "none" }}
              />
              {photoPreviewUrl ? (
                <img
                  src={photoPreviewUrl}
                  alt="Preview"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    borderRadius: "50%",
                    display: "block",
                  }}
                />
              ) : (
                <div className="upload-photo-placeholder">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--soul-text-3)" }}>
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                    <circle cx="12" cy="13" r="4" />
                  </svg>
                  <span className="upload-photo-hint">Photo</span>
                </div>
              )}
              {/* Hover overlay */}
              <div className="upload-photo-overlay">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
            </div>

            {/* Name input */}
            <div className="upload-name-col">
              <label className="upload-label">Their name</label>
              <input
                id="person-name"
                type="text"
                placeholder="e.g. Grandma Rose"
                value={personName}
                onChange={e => setPersonName(e.target.value)}
                className="upload-input"
                autoComplete="off"
              />
              <p className="upload-name-hint">This is how they'll appear in the gallery.</p>
            </div>
          </div>

          {/* Nickname & Relationship row */}
          <div className="upload-identity-row" style={{ marginTop: "1rem" }}>
            <div className="upload-name-col" style={{ flex: 1 }}>
              <label className="upload-label">Special Nickname <span className="upload-optional">Optional</span></label>
              <input
                type="text"
                placeholder="e.g. Beta, Champ, Son"
                value={nickname}
                onChange={e => setNickname(e.target.value)}
                className="upload-input"
                autoComplete="off"
              />
              <p className="upload-name-hint">What special name did they call you?</p>
            </div>
            
            <div className="upload-name-col" style={{ flex: 1, marginLeft: "1rem" }}>
              <label className="upload-label">Relationship <span className="upload-optional">Optional</span></label>
              <input
                type="text"
                placeholder="e.g. My Father, Grandma"
                value={relationship}
                onChange={e => setRelationship(e.target.value)}
                className="upload-input"
                autoComplete="off"
              />
              <p className="upload-name-hint">Who are they to you?</p>
            </div>
          </div>

          {/* Divider */}
          <div className="upload-divider" />

          {/* Audio recording drop zone */}
          <div className="upload-section-label">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--amber)" }}>
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
            Recording <span className="upload-required">Required</span>
          </div>

          <div
            className={`upload-dropzone ${isDragging ? "dropzone-drag" : selectedFile ? "dropzone-filled" : ""}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input ref={fileInputRef} type="file" accept="audio/*,video/mp4,video/webm" onChange={e => { const f = e.target.files?.[0]; if (f) { setSelectedFile(f); setError(null); } }} style={{ display: "none" }} />
            {selectedFile ? (
              <div className="dropzone-file-info">
                <div className="dropzone-file-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
                      stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <p className="dropzone-filename">{selectedFile.name}</p>
                  <p className="dropzone-filesize">{fmt(selectedFile.size)} · Click to change</p>
                </div>
              </div>
            ) : (
              <div className="dropzone-empty">
                <div className="dropzone-upload-icon">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <path d="M12 16V8M12 8L9 11M12 8L15 11M21 15V17C21 18.1046 20.1046 19 19 19H5C3.89543 19 3 18.1046 3 17V15"
                      stroke="var(--amber)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="dropzone-main-text">Drop audio file here</p>
                <p className="dropzone-sub-text">or click to browse · WAV, MP3, M4A, OGG, MP4</p>
              </div>
            )}
          </div>

          {/* Voice sample */}
          <div className="upload-section-label" style={{ marginTop: "1.25rem" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--violet)" }}>
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
            </svg>
            Voice Sample <span className="upload-optional">Optional</span>
          </div>
          <p className="upload-voice-hint">A clear 10–15s clip of just them speaking. Dramatically improves voice quality.</p>

          <div
            className={`upload-dropzone upload-voice-zone ${isVoiceDragging ? "dropzone-drag" : selectedVoiceFile ? "dropzone-filled" : ""}`}
            onDragOver={handleVoiceDragOver}
            onDragLeave={handleVoiceDragLeave}
            onDrop={handleVoiceDrop}
            onClick={() => voiceInputRef.current?.click()}
          >
            <input ref={voiceInputRef} type="file" accept="audio/*" onChange={e => { const f = e.target.files?.[0]; if (f) { setSelectedVoiceFile(f); setError(null); } }} style={{ display: "none" }} />
            {selectedVoiceFile ? (
              <div className="dropzone-file-info">
                <div className="dropzone-file-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z"
                      stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <p className="dropzone-filename">{selectedVoiceFile.name}</p>
                  <p className="dropzone-filesize">{fmt(selectedVoiceFile.size)} · Click to change</p>
                </div>
              </div>
            ) : (
              <p className="dropzone-sub-text" style={{ textAlign: "center", padding: "0.25rem 0" }}>
                Drop voice sample here or click to browse
              </p>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="upload-error animate-slide-down">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, color: "#f87171" }}>
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleUpload}
            disabled={!selectedFile}
            className={`upload-submit-btn ${selectedFile ? "submit-ready" : "submit-disabled"}`}
          >
            {selectedFile ? "Begin Preservation ✨" : "Select a recording first"}
          </button>

          <p className="upload-privacy-note">
            🔒 Your recordings are processed locally and never leave your machine.
          </p>
        </div>
      </div>
    </div>
  );
}
