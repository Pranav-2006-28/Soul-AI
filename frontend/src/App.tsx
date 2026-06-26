/**
 * App.tsx — Root component for Digital Soul.
 */

import { useState } from "react";
import Gallery from "./components/Gallery";
import UploadRecording from "./components/UploadRecording";
import ChatWindow from "./components/ChatWindow";
import "./App.css";

type AppView = "gallery" | "upload" | "chat";

export default function App() {
  const [view, setView] = useState<AppView>("gallery");
  const [activePersonId, setActivePersonId] = useState<string | null>(null);
  const [activePersonName, setActivePersonName] = useState<string>("");

  const handleSelectPerson = (personId: string, personName: string) => {
    setActivePersonId(personId);
    setActivePersonName(personName);
    setView("chat");
  };

  const handleAddNew = () => {
    setView("upload");
  };

  const handleUploadComplete = (personId: string, personName: string) => {
    setActivePersonId(personId);
    setActivePersonName(personName);
    setView("chat");
  };

  const handleUploadCancel = () => {
    setView("gallery");
  };

  const handleBackToGallery = () => {
    setActivePersonId(null);
    setActivePersonName("");
    setView("gallery");
  };

  if (view === "gallery") {
    return <Gallery onSelectPerson={handleSelectPerson} onAddNew={handleAddNew} />;
  }

  if (view === "upload") {
    return <UploadRecording onComplete={handleUploadComplete} onCancel={handleUploadCancel} />;
  }

  if (view === "chat" && activePersonId) {
    return (
      <ChatWindow
        personId={activePersonId}
        personName={activePersonName}
        onBack={handleBackToGallery}
      />
    );
  }

  // Fallback
  return <Gallery onSelectPerson={handleSelectPerson} onAddNew={handleAddNew} />;
}
