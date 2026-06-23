/**
 * App.tsx — Root component for Digital Soul.
 *
 * Manages the application flow:
 * 1. Check backend status on mount
 * 2. If memories exist → go straight to chat
 * 3. If no memories → show upload screen
 * 4. After upload processing completes → transition to chat
 */

import { useState, useEffect } from "react";
import UploadRecording from "./components/UploadRecording";
import ChatWindow from "./components/ChatWindow";
import { getStatus } from "./api/client";
import "./App.css";

type AppView = "loading" | "upload" | "chat";

export default function App() {
  const [view, setView] = useState<AppView>("loading");
  const [personName, setPersonName] = useState("Loved One");
  const [memoryCount, setMemoryCount] = useState(0);

  // Check backend status on mount
  useEffect(() => {
    const checkStatus = async () => {
      try {
        const status = await getStatus();

        if (status.state === "ready" && status.memory_count > 0) {
          // Memories already exist — go straight to chat
          setPersonName(status.person_name);
          setMemoryCount(status.memory_count);
          setView("chat");
        } else {
          // No memories yet — show upload screen
          setView("upload");
        }
      } catch {
        // Backend not running — show upload screen anyway
        setView("upload");
      }
    };

    checkStatus();
  }, []);

  const handleUploadComplete = (name: string) => {
    setPersonName(name);
    // Re-fetch status to get actual memory count
    getStatus()
      .then((status) => {
        setMemoryCount(status.memory_count);
        setView("chat");
      })
      .catch(() => {
        setMemoryCount(0);
        setView("chat");
      });
  };

  // Loading screen
  if (view === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center animate-fade-in">
          <div
            className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 animate-pulse-glow"
            style={{
              background:
                "linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(139, 92, 246, 0.15))",
              border: "1px solid rgba(245, 158, 11, 0.25)",
            }}
          >
            <span className="text-2xl">🕊️</span>
          </div>
          <p
            className="text-sm"
            style={{ color: "var(--color-soul-text-secondary)" }}
          >
            Connecting to Digital Soul...
          </p>
        </div>
      </div>
    );
  }

  // Upload screen
  if (view === "upload") {
    return <UploadRecording onComplete={handleUploadComplete} />;
  }

  // Chat screen
  return <ChatWindow personName={personName} memoryCount={memoryCount} />;
}
