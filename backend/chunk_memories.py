"""
chunk_memories.py — Uses Gemini API to split a transcript into discrete memory chunks.

One API call takes the full transcript and returns a structured JSON array
of memories, each with a topic, the original text, and keyword tags.
"""

from __future__ import annotations

import json
import os
import time
from google import genai

# Will be initialized with API key from .env
_client: genai.Client | None = None


def _get_client() -> genai.Client:
    """Lazy-initialize the Gemini client."""
    global _client
    if _client is None:
        api_key = os.getenv("GEMINI_API_KEY")
        if not api_key or api_key == "your_key_here":
            raise ValueError(
                "GEMINI_API_KEY not set. Please add your key to backend/.env"
            )
        _client = genai.Client(api_key=api_key)
        print("[chunk] Gemini client initialized.")
    return _client


CHUNKING_PROMPT = """You are a memory-preservation assistant. Given the following transcript of a conversation with an elderly person, split it into distinct memories, stories, life lessons, and topics they discussed.

Return STRICTLY as a JSON array of objects with these fields:
- "topic": a short descriptive title (e.g., "Childhood in the village", "How I met your grandmother")
- "text": the exact words/content from the transcript for this memory — preserve their original language, speech patterns, and expressions
- "tags": array of 2-3 keyword tags (e.g., ["childhood", "family", "village"])

Rules:
- Preserve their exact words and speaking style as much as possible
- Don't summarize or paraphrase — keep original language and phrasing
- Each chunk should be self-contained and meaningful (at least 2-3 sentences)
- Include emotional context and personality markers
- If they repeat a story or circle back to a topic, merge those parts into one chunk
- Capture small asides, jokes, and personal opinions — these define personality
- Return ONLY the JSON array, no other text or markdown formatting

Transcript:
{transcript}"""


def chunk_transcript(transcript: str, max_retries: int = 3) -> list[dict]:
    """
    Split a transcript into memory chunks using Gemini API.

    Args:
        transcript: The full transcript text.
        max_retries: Number of retries on failure (with exponential backoff).

    Returns:
        List of dicts, each with 'topic', 'text', and 'tags' fields.
    """
    client = _get_client()
    prompt = CHUNKING_PROMPT.format(transcript=transcript)

    for attempt in range(max_retries):
        try:
            models_to_try = ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash-lite-001"]
            response = None
            for model_name in models_to_try:
                try:
                    print(f"[chunk] Trying model {model_name}...")
                    response = client.models.generate_content(
                        model=model_name,
                        contents=prompt,
                    )
                    break
                except Exception as e:
                    if "503" in str(e) or "UNAVAILABLE" in str(e):
                        print(f"[chunk] Model {model_name} unavailable (503). Trying next...")
                        continue
                    raise e
            
            if not response:
                raise Exception("All fallback models are currently unavailable due to high demand.")

            raw_text = response.text.strip()

            # Strip markdown code fences if Gemini wraps the response
            if raw_text.startswith("```"):
                # Remove ```json or ``` prefix and trailing ```
                lines = raw_text.split("\n")
                # Find start and end of JSON
                start_idx = 1 if lines[0].startswith("```") else 0
                end_idx = len(lines) - 1 if lines[-1].strip() == "```" else len(lines)
                raw_text = "\n".join(lines[start_idx:end_idx])

            chunks = json.loads(raw_text)

            # Validate structure
            if not isinstance(chunks, list):
                raise ValueError("Response is not a JSON array")

            validated_chunks = []
            for i, chunk in enumerate(chunks):
                if not isinstance(chunk, dict):
                    continue
                validated = {
                    "topic": chunk.get("topic", f"Memory {i + 1}"),
                    "text": chunk.get("text", ""),
                    "tags": chunk.get("tags", []),
                }
                if validated["text"]:  # Only keep chunks with actual content
                    validated_chunks.append(validated)

            print(f"[chunk] Successfully extracted {len(validated_chunks)} memories.")
            return validated_chunks

        except json.JSONDecodeError as e:
            print(f"[chunk] JSON parse error (attempt {attempt + 1}): {e}")
            if attempt < max_retries - 1:
                wait = 2 ** attempt
                print(f"[chunk] Retrying in {wait}s...")
                time.sleep(wait)
            else:
                raise ValueError(
                    f"Failed to parse Gemini response as JSON after {max_retries} attempts. "
                    f"Raw response: {raw_text[:500]}"
                )

        except Exception as e:
            print(f"[chunk] Error (attempt {attempt + 1}): {e}")
            if attempt < max_retries - 1:
                wait = 2 ** attempt
                print(f"[chunk] Retrying in {wait}s...")
                time.sleep(wait)
            else:
                raise

    return []  # Should never reach here
