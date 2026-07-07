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
  const [activePersonPhoto, setActivePersonPhoto] = useState<string | null>(null);

  const handleSelectPerson = (personId: string, personName: string, personPhotoUrl?: string | null) => {
    setActivePersonId(personId);
    setActivePersonName(personName);
    setActivePersonPhoto(personPhotoUrl || null);
    setView("chat");
  };

  const handleAddNew = () => {
    setView("upload");
  };

  const handleUploadComplete = (personId: string, personName: string, personPhotoUrl?: string | null) => {
    setActivePersonId(personId);
    setActivePersonName(personName);
    setActivePersonPhoto(personPhotoUrl || null);
    setView("chat");
  };

  const handleUploadCancel = () => {
    setView("gallery");
  };

  const handleBackToGallery = () => {
    setActivePersonId(null);
    setActivePersonName("");
    setActivePersonPhoto(null);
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
        personPhotoUrl={activePersonPhoto}
        onBack={handleBackToGallery}
      />
    );
  }

  // Fallback
  return <Gallery onSelectPerson={handleSelectPerson} onAddNew={handleAddNew} />;
}
