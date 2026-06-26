/**
 * client.ts — API client for Digital Soul backend.
 *
 * All backend communication goes through these functions.
 * Base URL defaults to localhost:8000 for development.
 */

import type {
  UploadResponse,
  AskResponse,
  StatusResponse,
  MemoriesResponse,
} from "../types";

const API_BASE = "http://localhost:8000";

/**
 * Upload an audio recording for processing.
 */
export async function uploadRecording(
  file: File,
  personName: string,
  voiceSample?: File | null
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("person_name", personName);
  if (voiceSample) {
    formData.append("voice_sample", voiceSample);
  }

  const res = await fetch(`${API_BASE}/upload`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Upload failed");
  }

  return res.json();
}

/**
 * Ask a question to the digital soul.
 */
export async function askQuestion(question: string): Promise<AskResponse> {
  const res = await fetch(`${API_BASE}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Failed to get response");
  }

  return res.json();
}

/**
 * Get current processing status.
 */
export async function getStatus(): Promise<StatusResponse> {
  const res = await fetch(`${API_BASE}/status`);

  if (!res.ok) {
    throw new Error("Failed to fetch status");
  }

  return res.json();
}

/**
 * List all captured memory topics.
 */
export async function getMemories(): Promise<MemoriesResponse> {
  const res = await fetch(`${API_BASE}/memories`);

  if (!res.ok) {
    throw new Error("Failed to fetch memories");
  }

  return res.json();
}

/**
 * Build full URL for audio files served from the backend.
 */
export function getAudioUrl(relativePath: string): string {
  return `${API_BASE}${relativePath}`;
}

/**
 * Reset the backend state to clear memories and start fresh.
 */
export async function resetApp(): Promise<void> {
  const res = await fetch(`${API_BASE}/reset`, {
    method: "POST",
  });
  if (!res.ok) {
    throw new Error("Failed to reset application");
  }
}
