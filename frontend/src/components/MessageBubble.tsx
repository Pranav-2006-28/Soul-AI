/**
 * MessageBubble.tsx — Individual chat message display.
 *
 * User messages: right-aligned, solid amber.
 * Soul responses: left-aligned, glassmorphism with avatar, audio player, memory citation.
 */

import AudioPlayer from "./AudioPlayer";
import { getAudioUrl } from "../api/client";
import type { Message } from "../types";

interface MessageBubbleProps {
  message: Message;
  personName: string;
}

export default function MessageBubble({
  message,
  personName,
}: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isLoading = message.isLoading;

  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} animate-slide-up`}
      style={{ animationDelay: "0.05s" }}
    >
      <div
        className={`flex gap-3 max-w-[80%] ${
          isUser ? "flex-row-reverse" : "flex-row"
        }`}
      >
        {/* Avatar */}
        {!isUser && (
          <div
            className="flex-shrink-0 flex items-start pt-1"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold"
              style={{
                background:
                  "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(139, 92, 246, 0.2))",
                border: "1px solid rgba(245, 158, 11, 0.3)",
                color: "var(--color-soul-amber-light)",
              }}
            >
              {personName.charAt(0).toUpperCase()}
            </div>
          </div>
        )}

        {/* Bubble */}
        <div
          className={`rounded-2xl ${
            isUser
              ? "rounded-br-md px-4 py-3"
              : "rounded-bl-md px-4 py-3"
          }`}
          style={{
            background: isUser
              ? "linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(245, 158, 11, 0.1))"
              : "rgba(30, 41, 59, 0.6)",
            backdropFilter: isUser ? "none" : "blur(16px)",
            border: isUser
              ? "1px solid rgba(245, 158, 11, 0.25)"
              : "1px solid var(--color-soul-border)",
          }}
        >
          {/* Loading state (typing indicator) */}
          {isLoading ? (
            <div className="flex items-center gap-1.5 py-1 px-1">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          ) : (
            <>
              {/* Message text */}
              <p
                className="text-sm leading-relaxed whitespace-pre-wrap"
                style={{
                  color: isUser
                    ? "var(--color-soul-text)"
                    : "var(--color-soul-text)",
                  fontFamily: "var(--font-family-body)",
                }}
              >
                {isUser && message.text.includes("[VOICE]") 
                  ? "🎤 Voice message" 
                  : message.text}
              </p>

              {/* Audio player (soul responses only) */}
              {!isUser && message.audioUrl && (
                <div className="mt-3 -mx-1">
                  <AudioPlayer
                    src={getAudioUrl(message.audioUrl)}
                    compact
                    autoPlay={message.autoPlay}
                  />
                </div>
              )}

              {/* Memory citation tag (soul responses only) */}
              {!isUser && message.memoryTopic && message.memoryTopic !== "general" && (
                <div className="mt-2.5 flex items-center gap-1.5">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    className="flex-shrink-0"
                  >
                    <path
                      d="M6 1L7.5 4.5L11 5.2L8.5 7.5L9.1 11L6 9.3L2.9 11L3.5 7.5L1 5.2L4.5 4.5L6 1Z"
                      fill="rgba(139, 92, 246, 0.5)"
                    />
                  </svg>
                  <span
                    className="text-xs"
                    style={{ color: "var(--color-soul-text-muted)" }}
                  >
                    Based on memory: {message.memoryTopic}
                  </span>
                </div>
              )}
            </>
          )}

          {/* Timestamp */}
          {!isLoading && (
            <div
              className={`mt-1.5 text-xs ${isUser ? "text-right" : "text-left"}`}
              style={{ color: "var(--color-soul-text-muted)", opacity: 0.6 }}
            >
              {message.timestamp.toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
