/**
 * types.ts — Shared TypeScript types for Digital Soul frontend.
 */

/** A single chat message (from user or soul). */
export interface Message {
  id: string;
  role: "user" | "soul";
  text: string;
  audioUrl?: string;
  memoryTopic?: string;
  timestamp: Date;
  isLoading?: boolean;
}

/** A captured memory topic from the backend. */
export interface MemoryTopic {
  topic: string;
  tags: string[];
}

/** Response from POST /upload */
export interface UploadResponse {
  message: string;
  filename: string;
  person_name: string;
}

/** Response from POST /ask */
export interface AskResponse {
  text: string;
  audio_url: string | null;
  memory_topic: string;
  relevant_memories: number;
}

/** Response from GET /status */
export interface StatusResponse {
  state: string;
  memory_count: number;
  person_name: string;
  error: string | null;
  voice_available: boolean;
  detected_language: string;
}

/** Response from GET /memories */
export interface MemoriesResponse {
  count: number;
  topics: MemoryTopic[];
}
