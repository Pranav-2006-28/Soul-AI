/**
 * client.ts — API client for Digital Soul backend.
 */

import type {
  UploadResponse,
  AskResponse,
  StatusResponse,
  Person,
  MemoriesResponse,
  VoiceStatusResponse,
} from "../types";

const API_BASE = "http://localhost:8000";

async function extractError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json();
    return body.detail || body.message || fallback;
  } catch {
    return fallback;
  }
}

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3,
  baseDelayMs = 500
): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, attempt)));
      }
    }
  }
  throw lastErr;
}

export async function getPeople(): Promise<Person[]> {
  const res = await fetch(`${API_BASE}/people`);
  if (!res.ok) throw new Error("Failed to fetch people");
  const data = await res.json();
  return data.people;
}

export async function deletePerson(personId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/people/${personId}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete person");
}

export async function uploadRecording(
  file: File,
  personName: string,
  voiceSample?: File | null,
  photo?: File | null,
  nickname?: string,
  relationship?: string
): Promise<UploadResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("name", personName);
  if (voiceSample) formData.append("voice_sample", voiceSample);
  if (photo) formData.append("photo", photo);
  if (nickname) formData.append("nickname", nickname);
  if (relationship) formData.append("relationship", relationship);

  const res = await fetch(`${API_BASE}/people`, {
    method: "POST",
    body: formData,
  });

  if (!res.ok) throw new Error(await extractError(res, "Upload failed"));
  return res.json();
}

export async function askQuestion(personId: string, question: string): Promise<AskResponse> {
  return withRetry(async () => {
    const res = await fetch(`${API_BASE}/people/${personId}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    if (!res.ok) throw new Error(await extractError(res, "Failed to get response"));
    return res.json();
  }, 2);
}

export async function askQuestionVoice(personId: string, file: File): Promise<AskResponse & { transcribed_question: string }> {
  const formData = new FormData();
  formData.append("file", file);

  return withRetry(async () => {
    const res = await fetch(`${API_BASE}/people/${personId}/ask-voice`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error(await extractError(res, "Failed to get voice response"));
    return res.json();
  }, 1);
}

export async function getStatus(personId: string): Promise<StatusResponse> {
  return withRetry(async () => {
    const res = await fetch(`${API_BASE}/people/${personId}/status`);
    if (!res.ok) throw new Error("Failed to fetch status");
    return res.json();
  }, 2);
}

export async function getChatHistory(personId: string): Promise<any> {
  const res = await fetch(`${API_BASE}/people/${personId}/chat`);
  if (!res.ok) throw new Error("Failed to fetch chat history");
  return res.json();
}

export async function getMemories(personId: string): Promise<MemoriesResponse> {
  const res = await fetch(`${API_BASE}/people/${personId}/memories`);
  if (!res.ok) throw new Error("Failed to fetch memories");
  return res.json();
}

export async function getVoiceStatus(): Promise<VoiceStatusResponse> {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error("Failed to fetch voice status");
  const data = await res.json();
  return {
    engine: data.active_engine,
    voice_available: data.voice_available,
    voice_sample_ready: true, // We assume true for now, can be updated later
  };
}

export function getAudioUrl(relativePath: string): string {
  return `${API_BASE}${relativePath}`;
}
