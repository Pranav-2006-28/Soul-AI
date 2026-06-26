/**
 * ChatWindow.tsx — Main chat interface for talking to the digital soul.
 */

import { useState, useRef, useEffect, useCallback } from "react";
import MessageBubble from "./MessageBubble";
import { askQuestion, askQuestionVoice, getMemories, getChatHistory, getStatus } from "../api/client";
import type { Message, MemoryTopic } from "../types";

interface ChatWindowProps {
  personId: string;
  personName: string;
  onBack: () => void;
}

export default function ChatWindow({
  personId,
  personName,
  onBack,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(true); // Loading history initially
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [memoryTopics, setMemoryTopics] = useState<MemoryTopic[]>([]);
  const [memoryCount, setMemoryCount] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef       = useRef<HTMLInputElement>(null);
  const sendingRef = useRef(false);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);

  // Load chat history and topics on mount
  useEffect(() => {
    const init = async () => {
      try {
        setIsLoading(true);
        // Fetch status to get memory count
        const status = await getStatus(personId);
        setMemoryCount(status.status === "ready" ? 0 : 0); // Actually status doesn't return memory count anymore in our db model, wait we didn't include it in StatusResponse... Let's just use memory count from memory topics length or just not show it if not available.
        
        // Fetch topics
        const data = await getMemories(personId);
        setMemoryTopics(data.topics);
        setMemoryCount(data.count);
        
        // Fetch chat history
        const historyData = await getChatHistory(personId);
        
        if (historyData.messages && historyData.messages.length > 0) {
          const loadedMessages: Message[] = historyData.messages.map((m: any) => ({
            id: m.id,
            role: m.is_user ? "user" : "soul",
            text: m.text,
            audioUrl: m.audio_url,
            timestamp: new Date(m.created_at),
          }));
          setMessages(loadedMessages);
        } else {
          // Welcome message if no history
          const welcomeMsg: Message = {
            id: "welcome",
            role: "soul",
            text: `Hello, dear! I'm so glad you're here. I have memories from our conversation that I'd love to share with you. What would you like to know?`,
            timestamp: new Date(),
          };
          setMessages([welcomeMsg]);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    init();
  }, [personId]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    if (!isLoading) inputRef.current?.focus();
  }, [isLoading]);

  const sendMessage = useCallback(async () => {
    const question = input.trim();
    if (!question || isLoading || sendingRef.current) return;

    sendingRef.current = true;

    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      text: question,
      timestamp: new Date(),
    };

    const loadingMsg: Message = {
      id: `loading-${Date.now()}`,
      role: "soul",
      text: "",
      timestamp: new Date(),
      isLoading: true,
    };

    setMessages((prev) => [...prev, userMsg, loadingMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const response = await askQuestion(personId, question);

      const soulMsg: Message = {
        id: `soul-${Date.now()}`,
        role: "soul",
        text: response.text,
        audioUrl: response.audio_url ?? undefined,
        memoryTopic: response.memory_topic,
        timestamp: new Date(),
        autoPlay: true,
      };

      setMessages((prev) => {
        const withoutLoading = prev.filter((m) => !m.isLoading);
        return [...withoutLoading, soulMsg];
      });

    } catch (err) {
      const errorMsg: Message = {
        id: `error-${Date.now()}`,
        role: "soul",
        text: `I'm sorry, I couldn't process that right now. ${
          err instanceof Error ? err.message : "Please try again."
        }`,
        timestamp: new Date(),
      };

      setMessages((prev) => {
        const withoutLoading = prev.filter((m) => !m.isLoading);
        return [...withoutLoading, errorMsg];
      });
    } finally {
      setIsLoading(false);
      sendingRef.current = false;
      inputRef.current?.focus();
    }
  }, [input, isLoading, personId]);

  const sendVoiceMessage = async (file: File) => {
    if (isLoading || sendingRef.current) return;
    sendingRef.current = true;

    const userMsgId = `user-${Date.now()}`;
    const userMsg: Message = {
      id: userMsgId,
      role: "user",
      text: "🎤 [Audio message]",
      timestamp: new Date(),
    };

    const loadingMsg: Message = {
      id: `loading-${Date.now()}`,
      role: "soul",
      text: "",
      timestamp: new Date(),
      isLoading: true,
    };

    setMessages((prev) => [...prev, userMsg, loadingMsg]);
    setIsLoading(true);

    try {
      const response = await askQuestionVoice(personId, file);

      setMessages((prev) =>
        prev.map((m) =>
          m.id === userMsgId
            ? { ...m, text: response.transcribed_question || "🎤 [Audio message]" }
            : m
        )
      );

      const soulMsg: Message = {
        id: `soul-${Date.now()}`,
        role: "soul",
        text: response.text,
        audioUrl: response.audio_url ?? undefined,
        memoryTopic: response.memory_topic,
        timestamp: new Date(),
        autoPlay: true,
      };

      setMessages((prev) => {
        const withoutLoading = prev.filter((m) => !m.isLoading);
        return [...withoutLoading, soulMsg];
      });

    } catch (err) {
      const errorMsg: Message = {
        id: `error-${Date.now()}`,
        role: "soul",
        text: `I'm sorry, I couldn't process that right now. ${err instanceof Error ? err.message : "Please try again."}`,
        timestamp: new Date(),
      };
      setMessages((prev) => {
        const withoutLoading = prev.filter((m) => !m.isLoading);
        return [...withoutLoading, errorMsg];
      });
    } finally {
      setIsLoading(false);
      sendingRef.current = false;
      inputRef.current?.focus();
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const ext = mimeType.includes('mp4') ? 'mp4' : mimeType.includes('ogg') ? 'ogg' : 'webm';

        const audioBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const file = new File([audioBlob], `question.${ext}`, { type: mimeType });
        
        stream.getTracks().forEach((track) => track.stop());
        
        if (audioBlob.size < 1000) return;

        await sendVoiceMessage(file);
      };

      recorder.start();
      setIsRecording(true);
    } catch (err) {
      alert("Failed to access microphone.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleTopicClick = (topic: string) => {
    setInput(`Tell me about ${topic.toLowerCase()}`);
    inputRef.current?.focus();
    setSidebarOpen(false);
  };

  return (
    <div className="h-screen flex flex-col relative">
      <header className="flex-shrink-0 glass-elevated px-4 py-3 flex items-center gap-3 z-10" style={{ borderBottom: "1px solid var(--color-soul-border)" }}>
        <button onClick={onBack} className="p-2 rounded-xl text-xs hover:bg-white/10 transition-colors">
          ← Gallery
        </button>
        <div className="w-10 h-10 rounded-full flex items-center justify-center text-base font-bold flex-shrink-0" style={{ background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(139, 92, 246, 0.2))", border: "1.5px solid rgba(245, 158, 11, 0.35)", color: "var(--color-soul-amber-light)", fontFamily: "var(--font-family-heading)" }}>
          {personName.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold truncate" style={{ fontFamily: "var(--font-family-heading)", color: "var(--color-soul-text)" }}>{personName}</h1>
            <span className="flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium" style={{ background: "rgba(139, 92, 246, 0.12)", border: "1px solid rgba(139, 92, 246, 0.25)", color: "#a78bfa" }}>AI Reconstruction</span>
          </div>
          <p className="text-xs truncate" style={{ color: "var(--color-soul-text-muted)" }}>{memoryCount} memories preserved</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="flex-shrink-0 p-2 rounded-xl transition-colors cursor-pointer" style={{ background: sidebarOpen ? "rgba(245, 158, 11, 0.12)" : "rgba(148, 163, 184, 0.08)", border: `1px solid ${sidebarOpen ? "rgba(245, 158, 11, 0.25)" : "var(--color-soul-border)"}` }} title="View captured memories">
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M3 4.5H15M3 9H10.5M3 13.5H13.5" stroke={sidebarOpen ? "var(--color-soul-amber)" : "var(--color-soul-text-secondary)"} strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="max-w-2xl mx-auto space-y-4">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} personName={personName} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {sidebarOpen && (
          <aside className="w-72 flex-shrink-0 overflow-y-auto glass-elevated animate-slide-down" style={{ borderLeft: "1px solid var(--color-soul-border)" }}>
            <div className="p-4">
              <h2 className="text-sm font-semibold mb-3 flex items-center gap-2" style={{ fontFamily: "var(--font-family-heading)", color: "var(--color-soul-text)" }}>
                <span>✨</span>Captured Memories
              </h2>
              {memoryTopics.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--color-soul-text-muted)" }}>No memories yet...</p>
              ) : (
                <div className="space-y-2">
                  {memoryTopics.map((topic, i) => (
                    <button key={i} onClick={() => handleTopicClick(topic.topic)} className="w-full text-left px-3 py-2.5 rounded-xl transition-all duration-200 group cursor-pointer" style={{ background: "rgba(15, 23, 42, 0.4)", border: "1px solid var(--color-soul-border)" }}>
                      <p className="text-sm font-medium mb-1" style={{ color: "var(--color-soul-text)" }}>{topic.topic}</p>
                      {topic.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {topic.tags.map((tag, j) => (
                            <span key={j} className="text-xs px-1.5 py-0.5 rounded" style={{ background: "rgba(139, 92, 246, 0.1)", color: "var(--color-soul-text-muted)" }}>{tag}</span>
                          ))}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      <div className="flex-shrink-0 px-4 py-3" style={{ background: "rgba(15, 23, 42, 0.8)", backdropFilter: "blur(20px)", borderTop: "1px solid var(--color-soul-border)" }}>
        <div className="max-w-2xl mx-auto flex gap-3">
          <input ref={inputRef} type="text" placeholder={`Ask ${personName} something...`} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown} disabled={isLoading} className="flex-1 px-4 py-3 rounded-xl text-sm focus-ring transition-colors" style={{ background: "rgba(30, 41, 59, 0.6)", border: "1px solid var(--color-soul-border)", color: "var(--color-soul-text)", outline: "none" }} />
          <button onClick={toggleRecording} disabled={isLoading} className={`flex-shrink-0 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer ${isRecording ? 'animate-pulse' : ''}`} style={{ background: isRecording ? "rgba(239, 68, 68, 0.2)" : "rgba(100, 116, 139, 0.12)", border: `1px solid ${isRecording ? "rgba(239, 68, 68, 0.5)" : "transparent"}`, color: isRecording ? "#fca5a5" : "var(--color-soul-text-muted)" }} title={isRecording ? "Click to stop and send" : "Click to record"}>
            {isRecording ? "🔴" : "🎙️"}
          </button>
          <button onClick={sendMessage} disabled={!input.trim() || isLoading} className="flex-shrink-0 px-5 py-3 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:cursor-not-allowed" style={{ background: input.trim() && !isLoading ? "linear-gradient(135deg, var(--color-soul-amber), #d97706)" : "rgba(100, 116, 139, 0.12)", color: input.trim() && !isLoading ? "#0f172a" : "var(--color-soul-text-muted)", border: "none", opacity: input.trim() && !isLoading ? 1 : 0.5 }}>
            {isLoading ? "..." : "Send"}
          </button>
        </div>
      </div>
    </div>
  );
}
