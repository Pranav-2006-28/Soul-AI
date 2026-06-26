/**
 * ChatWindow.tsx — Main chat interface for talking to the digital soul.
 *
 * Features:
 * - Message history with auto-scroll
 * - Text input + send button
 * - Collapsible sidebar with memory topics
 * - AI Reconstruction disclaimer banner
 * - Responsive layout
 */

import { useState, useRef, useEffect, useCallback } from "react";
import MessageBubble from "./MessageBubble";
import { askQuestion, getMemories, resetApp } from "../api/client";
import type { Message, MemoryTopic } from "../types";

interface ChatWindowProps {
  personName: string;
  memoryCount: number;
}

export default function ChatWindow({
  personName,
  memoryCount: initialMemoryCount,
}: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [memoryTopics, setMemoryTopics] = useState<MemoryTopic[]>([]);
  const [memoryCount] = useState(initialMemoryCount);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load memory topics
  useEffect(() => {
    const loadTopics = async () => {
      try {
        const data = await getMemories();
        setMemoryTopics(data.topics);
      } catch {
        // Non-critical — topics just won't show
      }
    };
    loadTopics();
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Add welcome message on first load
  useEffect(() => {
    const welcomeMsg: Message = {
      id: "welcome",
      role: "soul",
      text: `Hello, dear! I'm so glad you're here. I have ${initialMemoryCount} memories from our conversation that I'd love to share with you. What would you like to know?`,
      timestamp: new Date(),
    };
    setMessages([welcomeMsg]);
  }, [initialMemoryCount]);

  const sendMessage = useCallback(async () => {
    const question = input.trim();
    if (!question || isLoading) return;

    // Add user message
    const userMsg: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      text: question,
      timestamp: new Date(),
    };

    // Add loading indicator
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
      const response = await askQuestion(question);

      // Replace loading message with actual response
      const soulMsg: Message = {
        id: `soul-${Date.now()}`,
        role: "soul",
        text: response.text,
        audioUrl: response.audio_url ?? undefined,
        memoryTopic: response.memory_topic,
        timestamp: new Date(),
      };

      setMessages((prev) => {
        const withoutLoading = prev.filter((m) => !m.isLoading);
        return [...withoutLoading, soulMsg];
      });
    } catch (err) {
      // Replace loading with error message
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
      inputRef.current?.focus();
    }
  }, [input, isLoading]);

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

  const handleReset = async () => {
    if (confirm("Are you sure you want to start over? This will wipe the current memory.")) {
      try {
        await resetApp();
        window.location.reload();
      } catch (e) {
        alert("Failed to reset: " + e);
      }
    }
  };

  return (
    <div className="h-screen flex flex-col relative">
      {/* ===== Header ===== */}
      <header
        className="flex-shrink-0 glass-elevated px-4 py-3 flex items-center gap-3 z-10"
        style={{
          borderBottom: "1px solid var(--color-soul-border)",
        }}
      >
        {/* Avatar */}
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-base font-bold flex-shrink-0"
          style={{
            background:
              "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(139, 92, 246, 0.2))",
            border: "1.5px solid rgba(245, 158, 11, 0.35)",
            color: "var(--color-soul-amber-light)",
            fontFamily: "var(--font-family-heading)",
          }}
        >
          {personName.charAt(0).toUpperCase()}
        </div>

        {/* Name + badge */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h1
              className="text-base font-semibold truncate"
              style={{
                fontFamily: "var(--font-family-heading)",
                color: "var(--color-soul-text)",
              }}
            >
              {personName}
            </h1>
            <span
              className="flex-shrink-0 px-2 py-0.5 rounded-full text-xs font-medium"
              style={{
                background: "rgba(139, 92, 246, 0.12)",
                border: "1px solid rgba(139, 92, 246, 0.25)",
                color: "#a78bfa",
              }}
            >
              AI Reconstruction
            </span>
          </div>
          <p
            className="text-xs truncate"
            style={{ color: "var(--color-soul-text-muted)" }}
          >
            {memoryCount} memories preserved
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {/* Start Over button */}
          <button
            onClick={handleReset}
            className="flex-shrink-0 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer"
            style={{
              background: "rgba(239, 68, 68, 0.1)",
              border: "1px solid rgba(239, 68, 68, 0.25)",
              color: "#fca5a5",
            }}
            title="Wipe memories and start over"
          >
            Start Over
          </button>

          {/* Memories sidebar toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="flex-shrink-0 p-2 rounded-xl transition-colors cursor-pointer"
          style={{
            background: sidebarOpen
              ? "rgba(245, 158, 11, 0.12)"
              : "rgba(148, 163, 184, 0.08)",
            border: `1px solid ${
              sidebarOpen
                ? "rgba(245, 158, 11, 0.25)"
                : "var(--color-soul-border)"
            }`,
          }}
          title="View captured memories"
          id="sidebar-toggle"
        >
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
            <path
              d="M3 4.5H15M3 9H10.5M3 13.5H13.5"
              stroke={
                sidebarOpen
                  ? "var(--color-soul-amber)"
                  : "var(--color-soul-text-secondary)"
              }
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
        </button>
        </div>
      </header>

      {/* ===== Disclaimer banner ===== */}
      <div
        className="flex-shrink-0 px-4 py-2 text-center text-xs"
        style={{
          background: "rgba(139, 92, 246, 0.06)",
          borderBottom: "1px solid rgba(139, 92, 246, 0.1)",
          color: "var(--color-soul-text-muted)",
        }}
      >
        💜 This is an AI reconstruction built from recorded memories — not the
        real person.
      </div>

      {/* ===== Main content area ===== */}
      <div className="flex-1 flex overflow-hidden">
        {/* --- Chat messages --- */}
        <div className="flex-1 overflow-y-auto px-4 py-4">
          <div className="max-w-2xl mx-auto space-y-4">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                personName={personName}
              />
            ))}
            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* --- Sidebar: Memory Topics --- */}
        {sidebarOpen && (
          <aside
            className="w-72 flex-shrink-0 overflow-y-auto glass-elevated animate-slide-down"
            style={{
              borderLeft: "1px solid var(--color-soul-border)",
            }}
          >
            <div className="p-4">
              <h2
                className="text-sm font-semibold mb-3 flex items-center gap-2"
                style={{
                  fontFamily: "var(--font-family-heading)",
                  color: "var(--color-soul-text)",
                }}
              >
                <span>✨</span>
                Captured Memories
              </h2>

              {memoryTopics.length === 0 ? (
                <p
                  className="text-xs"
                  style={{ color: "var(--color-soul-text-muted)" }}
                >
                  Loading memories...
                </p>
              ) : (
                <div className="space-y-2">
                  {memoryTopics.map((topic, i) => (
                    <button
                      key={i}
                      onClick={() => handleTopicClick(topic.topic)}
                      className="w-full text-left px-3 py-2.5 rounded-xl transition-all duration-200 group cursor-pointer"
                      style={{
                        background: "rgba(15, 23, 42, 0.4)",
                        border: "1px solid var(--color-soul-border)",
                      }}
                      onMouseOver={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "rgba(245, 158, 11, 0.08)";
                        (e.currentTarget as HTMLElement).style.borderColor =
                          "rgba(245, 158, 11, 0.2)";
                      }}
                      onMouseOut={(e) => {
                        (e.currentTarget as HTMLElement).style.background =
                          "rgba(15, 23, 42, 0.4)";
                        (e.currentTarget as HTMLElement).style.borderColor =
                          "var(--color-soul-border)";
                      }}
                    >
                      <p
                        className="text-sm font-medium mb-1"
                        style={{ color: "var(--color-soul-text)" }}
                      >
                        {topic.topic}
                      </p>
                      {topic.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {topic.tags.map((tag, j) => (
                            <span
                              key={j}
                              className="text-xs px-1.5 py-0.5 rounded"
                              style={{
                                background: "rgba(139, 92, 246, 0.1)",
                                color: "var(--color-soul-text-muted)",
                              }}
                            >
                              {tag}
                            </span>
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

      {/* ===== Input area ===== */}
      <div
        className="flex-shrink-0 px-4 py-3"
        style={{
          background: "rgba(15, 23, 42, 0.8)",
          backdropFilter: "blur(20px)",
          borderTop: "1px solid var(--color-soul-border)",
        }}
      >
        <div className="max-w-2xl mx-auto flex gap-3">
          <input
            ref={inputRef}
            type="text"
            placeholder={`Ask ${personName} something...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            className="flex-1 px-4 py-3 rounded-xl text-sm focus-ring transition-colors"
            style={{
              background: "rgba(30, 41, 59, 0.6)",
              border: "1px solid var(--color-soul-border)",
              color: "var(--color-soul-text)",
              outline: "none",
            }}
            id="chat-input"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className="flex-shrink-0 px-5 py-3 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer disabled:cursor-not-allowed"
            style={{
              background:
                input.trim() && !isLoading
                  ? "linear-gradient(135deg, var(--color-soul-amber), #d97706)"
                  : "rgba(100, 116, 139, 0.12)",
              color:
                input.trim() && !isLoading
                  ? "#0f172a"
                  : "var(--color-soul-text-muted)",
              border: "none",
              opacity: input.trim() && !isLoading ? 1 : 0.5,
            }}
            id="send-btn"
          >
            {isLoading ? (
              <svg
                className="animate-spin-slow w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="3"
                  opacity="0.3"
                />
                <path
                  d="M12 2a10 10 0 0 1 10 10"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            ) : (
              "Send"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
