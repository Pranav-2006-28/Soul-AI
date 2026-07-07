/**
 * types.ts — Shared TypeScript types for Digital Soul frontend.
 */

/** A single chat message (from user or soul). */
export interface Message {
  id: string;
  role: "user" | "soul";
  text: string;
  audioUrl?: string | null;
  memoryTopic?: string;
  timestamp: Date;
  isLoading?: boolean;
  autoPlay?: boolean;
}

export interface Person {
  id: string;
  name: string;
  created_at: string;
  memory_count: number;
  photo_url?: string | null;
}

/** A captured memory topic from the backend. */
export interface MemoryTopic {
  topic: string;
  tags: string[];
}

export interface UploadResponse {
  message: string;
  person_id: string;
  name: string;
}

export interface AskResponse {
  text: string;
  audio_url: string | null;
  memory_topic: string;
  relevant_memories: number;
}

export interface StatusResponse {
  status: string;
  error: string | null;
}

export interface VoiceStatusResponse {
  engine: "xtts" | "elevenlabs" | "none";
  voice_available: boolean;
  voice_sample_ready: boolean;
}

export interface MemoriesResponse {
  count: number;
  topics: MemoryTopic[];
}
