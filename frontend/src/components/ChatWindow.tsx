/**
 * ChatWindow.tsx — Premium Voice + Text Soul Chat Interface.
 *
 * Features:
 * - Loads full previous chat history on open (no more blank screen)
 * - Text input + voice button side by side in the footer
 * - Auto-play audio on new soul responses (ref-tracked, no double-play)
 * - High-quality MediaRecorder settings for clearer voice
 * - Animated avatar that reacts to speaking / recording
 * - Glassmorphism message bubbles with smooth slide-in animations
 */

import { useState, useRef, useEffect, useCallback } from "react";
import {
  askQuestionVoice,
  askQuestion,
  getMemories,
  getChatHistory,
  getAudioUrl,
} from "../api/client";
import type { Message } from "../types";
import AudioPlayer from "./AudioPlayer";

interface ChatWindowProps {
  personId: string;
  personName: string;
  personPhotoUrl?: string | null;
  onBack: () => void;
}

export default function ChatWindow({
  personId,
  personName,
  personPhotoUrl,
  onBack,
}: ChatWindowProps) {
  const [messages, setMessages]     = useState<Message[]>([]);
  const [isLoading, setIsLoading]   = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);
  const [memoryCount, setMemoryCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying]   = useState(false);
  const [textInput, setTextInput]   = useState("");

  const sendingRef        = useRef(false);
  const mediaRecorderRef  = useRef<MediaRecorder | null>(null);
  const audioChunksRef    = useRef<BlobPart[]>([]);
  const audioRef          = useRef<HTMLAudioElement>(null);
  const playedIdsRef      = useRef<Set<string>>(new Set());
  const messagesEndRef    = useRef<HTMLDivElement>(null);
  const textareaRef       = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom whenever messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Load chat history + memories on mount ─────────────────────────
  useEffect(() => {
    const init = async () => {
      setIsHistoryLoading(true);
      try {
        // Parallel fetch: memories count + full chat history
        const [memoriesData, historyData] = await Promise.all([
          getMemories(personId),
          getChatHistory(personId),
        ]);

        setMemoryCount(memoriesData.count);

        const historyMsgs: Message[] = (historyData.messages ?? []).map(
          (m: { id: string; is_user: boolean; text: string; audio_url?: string | null; created_at: string }) => ({
            id: m.id,
            role: m.is_user ? ("user" as const) : ("soul" as const),
            text: (m.is_user && m.text.includes("[VOICE]")) ? "🎤 Voice message" : m.text,
            audioUrl: m.audio_url ?? undefined,
            memoryTopic: undefined, // History doesn't fetch memory topics easily yet
            timestamp: new Date(m.created_at),
            autoPlay: false,
          })
        );

        if (historyMsgs.length > 0) {
          setMessages(historyMsgs);
        } else {
          // Fresh conversation — show welcome
          setMessages([
            {
              id: "welcome",
              role: "soul",
              text: `Hello! I'm ${personName}. I'm here and listening — speak or type anything you'd like to ask me.`,
              timestamp: new Date(),
            },
          ]);
        }
      } catch {
        setMessages([
          {
            id: "welcome",
            role: "soul",
            text: `Hello! I'm ${personName}. Ask me anything.`,
            timestamp: new Date(),
          },
        ]);
      } finally {
        setIsHistoryLoading(false);
      }
    };
    init();
  }, [personId, personName]);

  // ── Auto-play audio for new soul messages ─────────────────────────
  useEffect(() => {
    const lastMsg = messages[messages.length - 1];
    if (
      lastMsg?.role === "soul" &&
      lastMsg.audioUrl &&
      lastMsg.autoPlay &&
      !playedIdsRef.current.has(lastMsg.id)
    ) {
      playedIdsRef.current.add(lastMsg.id);
      if (audioRef.current) {
        audioRef.current.src = getAudioUrl(lastMsg.audioUrl);
        audioRef.current.load();
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch((e) => console.warn("Auto-play blocked:", e));
      }
    }
  }, [messages]);

  // ── Shared: add user + loading bubbles ────────────────────────────
  const beginSend = (userText: string): { userMsgId: string; loadingMsgId: string } => {
    const userMsgId    = `user-${Date.now()}`;
    const loadingMsgId = `loading-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", text: userText, timestamp: new Date() },
      { id: loadingMsgId, role: "soul", text: "", timestamp: new Date(), isLoading: true },
    ]);
    setIsLoading(true);
    return { userMsgId, loadingMsgId };
  };

  const finishSend = (
    userMsgId: string,
    finalUserText: string,
    soulText: string,
    audioUrl?: string,
    memoryTopic?: string
  ) => {
    const soulMsgId = `soul-${Date.now()}`;
    setMessages((prev) => {
      const withoutLoading = prev.filter((m) => !m.isLoading);
      const cleanUserText = finalUserText.includes("[VOICE]") ? "🎤 Voice message" : finalUserText;
      return withoutLoading.map((m) =>
        m.id === userMsgId ? { ...m, text: cleanUserText } : m
      ).concat({
        id: soulMsgId,
        role: "soul",
        text: soulText,
        audioUrl,
        memoryTopic,
        timestamp: new Date(),
        autoPlay: false,
      });
    });
  };

  const handleError = () => {
    setMessages((prev) => {
      const withoutLoading = prev.filter((m) => !m.isLoading);
      return [
        ...withoutLoading,
        {
          id: `error-${Date.now()}`,
          role: "soul" as const,
          text: "I'm sorry, something went wrong. Please try again.",
          timestamp: new Date(),
        },
      ];
    });
  };

  // ── Send text message ─────────────────────────────────────────────
  const sendTextMessage = useCallback(async () => {
    const text = textInput.trim();
    if (!text || isLoading || sendingRef.current) return;
    sendingRef.current = true;
    setTextInput("");

    const { userMsgId } = beginSend(text);

    try {
      const response = await askQuestion(personId, text);
      finishSend(userMsgId, text, response.text, response.audio_url ?? undefined, response.memory_topic);
    } catch {
      handleError();
    } finally {
      setIsLoading(false);
      sendingRef.current = false;
    }
  }, [textInput, isLoading, personId]);

  // ── Send voice message ────────────────────────────────────────────
  const sendVoiceMessage = async (file: File) => {
    if (isLoading || sendingRef.current) return;
    sendingRef.current = true;

    const { userMsgId } = beginSend("🎤 Transcribing…");

    try {
      const response = await askQuestionVoice(personId, file);
      finishSend(
        userMsgId,
        response.transcribed_question || "🎤 Voice message",
        response.text,
        response.audio_url ?? undefined,
        response.memory_topic
      );
    } catch {
      handleError();
    } finally {
      setIsLoading(false);
      sendingRef.current = false;
    }
  };

  // ── Recording ─────────────────────────────────────────────────────
  const startRecording = async () => {
    if (isLoading) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 44100, channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });

      // Pick best supported MIME type for quality
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ].find((t) => MediaRecorder.isTypeSupported(t)) || "";

      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 128000 } : {});
      mediaRecorderRef.current = recorder;
      audioChunksRef.current   = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const type = recorder.mimeType || "audio/webm";
        const ext  = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
        const blob = new Blob(audioChunksRef.current, { type });
        const file = new File([blob], `question.${ext}`, { type });
        stream.getTracks().forEach((t) => t.stop());
        if (blob.size < 1000) return;
        await sendVoiceMessage(file);
      };

      recorder.start(); // Do NOT use timeslice, ensures well-formed WebM headers for backend
      setIsRecording(true);
    } catch {
      alert("Microphone access denied. Please allow microphone permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // ── Textarea auto-resize + Enter to send ─────────────────────────
  const handleTextKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendTextMessage();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTextInput(e.target.value);
    // Auto-resize
    const ta = e.target;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 120) + "px";
  };

  const resolvePhotoUrl = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith("blob:") || url.startsWith("http")) return url;
    return getAudioUrl(url);
  };

  const currentPhoto = resolvePhotoUrl(personPhotoUrl);
  const initials     = personName.charAt(0).toUpperCase();

  const formatTime = (date: Date) =>
    date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className="chat-root">
      <div className="chat-ambient" />

      {/* ── Header ── */}
      <header className="chat-header">
        <button onClick={onBack} className="chat-back-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>

        <div className="chat-header-person">
          <div className={`chat-header-avatar ${isPlaying ? "avatar-glow-purple" : isRecording ? "avatar-glow-red" : ""}`}>
            {currentPhoto
              ? <img src={currentPhoto} alt={personName} className="avatar-img" />
              : <span>{initials}</span>}
          </div>
          <div>
            <div className="chat-header-name">{personName}</div>
            <div className="chat-header-sub">
              {isPlaying ? "Speaking…" : isRecording ? "Listening…" : isHistoryLoading ? "Loading…" : `${memoryCount} memories`}
            </div>
          </div>
        </div>

        <div style={{ width: 80 }} />
      </header>

      {/* ── Messages ── */}
      <div className="chat-body">
        {isHistoryLoading ? (
          <div className="chat-history-loading">
            <div className="chat-history-spinner">
              <div className="spinner" style={{ width: 28, height: 28, borderWidth: 3 }} />
            </div>
            <p className="chat-history-text">Loading conversation…</p>
          </div>
        ) : (
          <div className="chat-messages">
            {messages.map((msg, i) => {
              const isUser       = msg.role === "user";
              const isLoadingMsg = msg.isLoading;
              return (
                <div
                  key={msg.id}
                  className={`msg-row ${isUser ? "msg-row-user" : "msg-row-soul"}`}
                  style={{ animationDelay: `${Math.min(i * 0.03, 0.3)}s` }}
                >
                  {/* Soul avatar */}
                  {!isUser && (
                    <div className="msg-avatar">
                      {currentPhoto
                        ? <img src={currentPhoto} alt={personName} className="avatar-img" />
                        : <span style={{ fontSize: "0.85rem", fontWeight: 600, color: "#fbbf24" }}>{initials}</span>}
                    </div>
                  )}

                  <div className={`msg-content ${isUser ? "msg-content-user" : "msg-content-soul"}`}>
                    {isLoadingMsg ? (
                      <div className="msg-bubble soul-bubble">
                        <div className="typing-indicator">
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                          <span className="typing-dot" />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className={`msg-bubble ${isUser ? "user-bubble" : "soul-bubble"}`}>
                          <p className="msg-text">{msg.text}</p>

                          {!isUser && msg.audioUrl && (
                            <div className="msg-audio-wrap">
                              <AudioPlayer src={getAudioUrl(msg.audioUrl)} compact autoPlay={false} />
                            </div>
                          )}

                          {!isUser && msg.memoryTopic && msg.memoryTopic !== "general" && msg.memoryTopic !== "None" && (
                            <div className="msg-memory-tag">
                              <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                                <path d="M6 1L7.5 4.5L11 5.2L8.5 7.5L9.1 11L6 9.3L2.9 11L3.5 7.5L1 5.2L4.5 4.5L6 1Z" fill="rgba(139,92,246,0.7)" />
                              </svg>
                              <span>Memory: {msg.memoryTopic}</span>
                            </div>
                          )}
                        </div>
                        <div className={`msg-time ${isUser ? "msg-time-right" : "msg-time-left"}`}>
                          {formatTime(msg.timestamp)}
                        </div>
                      </>
                    )}
                  </div>

                  {/* User avatar */}
                  {isUser && (
                    <div className="msg-avatar user-avatar">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* ── Footer: Text input + Mic button ── */}
      <footer className="chat-footer">
        {/* Status pills */}
        {isRecording && (
          <div className="chat-status-bar">
            <div className="recording-pill">
              <span className="rec-dot" />
              Recording… release mic to send
            </div>
          </div>
        )}
        {isLoading && !isRecording && (
          <div className="chat-status-bar">
            <div className="processing-pill">
              <div className="spinner" />
              Thinking…
            </div>
          </div>
        )}

        <div className="chat-input-row">
          {/* Text input */}
          <div className="chat-textarea-wrap">
            <textarea
              ref={textareaRef}
              className="chat-textarea"
              placeholder="Type a message… (Enter to send)"
              value={textInput}
              onChange={handleTextChange}
              onKeyDown={handleTextKeyDown}
              disabled={isLoading || isRecording}
              rows={1}
            />
            {/* Send text button (only when text is present) */}
            {textInput.trim() && (
              <button
                className="chat-send-btn"
                onClick={sendTextMessage}
                disabled={isLoading}
                title="Send message"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13" />
                  <polygon points="22 2 15 22 11 13 2 9 22 2" />
                </svg>
              </button>
            )}
          </div>

          {/* Mic button */}
          <button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onTouchStart={(e) => { e.preventDefault(); startRecording(); }}
            onTouchEnd={(e) => { e.preventDefault(); stopRecording(); }}
            disabled={isLoading && !isRecording}
            className={`mic-btn ${isRecording ? "mic-btn-active" : ""}`}
            title="Hold to speak"
          >
            {isRecording && (
              <>
                <span className="mic-ring mic-ring-1" />
                <span className="mic-ring mic-ring-2" />
              </>
            )}
            <svg className="mic-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {isRecording
                ? <rect x="6" y="6" width="12" height="12" rx="2" ry="2" fill="currentColor" stroke="none" />
                : <>
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                    <line x1="12" x2="12" y1="19" y2="22" />
                  </>
              }
            </svg>
          </button>
        </div>
      </footer>

      {/* Hidden audio element for auto-play */}
      <audio
        ref={audioRef}
        onPlay={() => setIsPlaying(true)}
        onEnded={() => setIsPlaying(false)}
        onPause={() => setIsPlaying(false)}
        crossOrigin="anonymous"
      />
    </div>
  );
}
