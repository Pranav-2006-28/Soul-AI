import { useState, useEffect } from "react";
import { getPeople, deletePerson } from "../api/client";
import type { Person } from "../types";

interface GalleryProps {
  onSelectPerson: (personId: string, personName: string) => void;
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
      setError(err instanceof Error ? err.message : "Failed to load people");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, personId: string) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this person? This cannot be undone.")) {
      try {
        await deletePerson(personId);
        setPeople(people.filter((p) => p.id !== personId));
      } catch (err) {
        alert("Failed to delete person");
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.15), transparent 60%)" }}>
        <div className="animate-pulse-glow">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-8 relative overflow-hidden" style={{ background: "radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.15), transparent 60%)" }}>
      <div className="max-w-6xl mx-auto z-10 relative">
        <header className="mb-12 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 animate-float" style={{ background: "linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(139, 92, 246, 0.15))", boxShadow: "0 0 30px rgba(139, 92, 246, 0.2)", border: "1px solid rgba(255, 255, 255, 0.1)" }}>
            <span className="text-3xl">✨</span>
          </div>
          <h1 className="text-4xl font-bold mb-2 text-gradient tracking-tight" style={{ fontFamily: "var(--font-family-heading)" }}>Digital Soul Gallery</h1>
          <p className="text-sm" style={{ color: "var(--color-soul-text-secondary)" }}>Choose a preserved soul or add a new one.</p>
        </header>

        {error && <div className="text-red-400 mb-4 text-center">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {people.map((person) => (
            <div
              key={person.id}
              onClick={() => onSelectPerson(person.id, person.name)}
              className="glass rounded-3xl p-6 relative overflow-hidden group cursor-pointer animate-scale-in transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_30px_rgba(139,92,246,0.3)]"
              style={{ border: "1px solid rgba(255, 255, 255, 0.08)", background: "rgba(15, 23, 42, 0.55)", backdropFilter: "blur(24px)" }}
            >
              <button
                onClick={(e) => handleDelete(e, person.id)}
                className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity p-2 bg-red-500/20 hover:bg-red-500/40 rounded-full text-red-200"
                title="Delete Person"
              >
                ✕
              </button>
              <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center text-xl font-bold" style={{ background: "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(139, 92, 246, 0.2))", border: "1.5px solid rgba(245, 158, 11, 0.35)", color: "var(--color-soul-amber-light)" }}>
                {person.name.charAt(0).toUpperCase()}
              </div>
              <h3 className="text-lg font-semibold text-center mb-1 truncate text-white">{person.name}</h3>
              <p className="text-xs text-center mb-4" style={{ color: "var(--color-soul-text-muted)" }}>
                {person.memory_count} memories
              </p>
            </div>
          ))}

          {/* Add New Card */}
          <div
            onClick={onAddNew}
            className="glass rounded-3xl p-6 relative overflow-hidden group cursor-pointer animate-scale-in flex flex-col items-center justify-center min-h-[220px] transition-all duration-300 hover:-translate-y-1 hover:bg-white/5"
            style={{ border: "2px dashed rgba(255, 255, 255, 0.2)", background: "rgba(15, 23, 42, 0.3)", backdropFilter: "blur(24px)" }}
          >
            <div className="w-16 h-16 rounded-full mb-4 flex items-center justify-center text-3xl font-light text-white/50 group-hover:text-white transition-colors" style={{ background: "rgba(255, 255, 255, 0.05)" }}>
              +
            </div>
            <h3 className="text-lg font-semibold text-white/70 group-hover:text-white transition-colors">Add new person</h3>
          </div>
        </div>
      </div>
    </div>
  );
}
