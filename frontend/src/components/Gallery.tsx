/**
 * Gallery.tsx — Premium soul selection gallery.
 */

import { useState, useEffect } from "react";
import { getPeople, deletePerson, getAudioUrl } from "../api/client";
import type { Person } from "../types";

interface GalleryProps {
  onSelectPerson: (personId: string, personName: string, photoUrl?: string | null) => void;
  onAddNew: () => void;
}

export default function Gallery({ onSelectPerson, onAddNew }: GalleryProps) {
  const [people, setPeople] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchPeople();
  }, []);

  const fetchPeople = async () => {
    try {
      setIsLoading(true);
      const data = await getPeople();
      setPeople(data);
      setError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load";
      const isNetwork = msg.toLowerCase().includes("fetch") || msg.toLowerCase().includes("network");
      setError(isNetwork
        ? "Backend server is offline. Please start the backend on port 8000."
        : msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, personId: string) => {
    e.stopPropagation();
    if (confirm("Delete this soul? This cannot be undone.")) {
      try {
        await deletePerson(personId);
        setPeople(people.filter((p) => p.id !== personId));
      } catch {
        alert("Failed to delete person.");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="gallery-root" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1rem" }}>
          <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
          <p style={{ color: "var(--soul-text-2)", fontSize: "0.875rem" }}>Loading souls…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="gallery-root">
      <div className="gallery-inner">
        <header className="gallery-header">
          <div className="gallery-logo animate-float">
            <span style={{ fontSize: "2rem" }}>✨</span>
          </div>
          <h1 className="gallery-title">Digital Soul</h1>
          <p className="gallery-subtitle">Choose a preserved soul to speak with, or add a new one.</p>
        </header>

        {error && (
          <div style={{
            background: "rgba(239,68,68,0.1)",
            border: "1px solid rgba(239,68,68,0.25)",
            borderRadius: "0.75rem",
            padding: "0.75rem 1rem",
            color: "#fca5a5",
            fontSize: "0.875rem",
            marginBottom: "1.5rem",
            textAlign: "center",
          }}>
            {error}
          </div>
        )}

        <div className="gallery-grid">
          {people.map((person, i) => (
            <div
              key={person.id}
              onClick={() => onSelectPerson(person.id, person.name, person.photo_url)}
              className="gallery-card"
              style={{ animationDelay: `${i * 0.06}s` }}
            >
              <button
                onClick={(e) => handleDelete(e, person.id)}
                className="gallery-delete-btn"
                title="Delete"
              >
                ✕
              </button>

              <div className="gallery-card-avatar">
                {person.photo_url ? (
                  <img
                    src={getAudioUrl(person.photo_url)}
                    alt={person.name}
                    className="avatar-img"
                  />
                ) : (
                  person.name.charAt(0).toUpperCase()
                )}
              </div>

              <div className="gallery-card-name">{person.name}</div>
              <div className="gallery-card-meta">{person.memory_count} memories preserved</div>

              <div style={{
                width: "100%",
                padding: "0.5rem 0.75rem",
                background: "rgba(139,92,246,0.1)",
                border: "1px solid rgba(139,92,246,0.2)",
                borderRadius: "0.5rem",
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "rgba(139,92,246,0.9)",
                textAlign: "center",
                letterSpacing: "0.02em",
              }}>
                Speak with soul →
              </div>
            </div>
          ))}

          {/* Add New Card */}
          <div className="gallery-add-card" onClick={onAddNew}>
            <div className="gallery-add-icon">+</div>
            <div className="gallery-add-label">Add new person</div>
            <p style={{ fontSize: "0.7rem", color: "var(--soul-text-3)", marginTop: "0.375rem", textAlign: "center" }}>
              Upload recordings & voice sample
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
