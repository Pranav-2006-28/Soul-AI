"""
persona.py — Persona engine for generating grounded, in-character responses.

Retrieves relevant memories from ChromaDB, constructs a carefully grounded
prompt, and calls Gemini API to generate a response in the person's style.
"""

from __future__ import annotations

import os
from google import genai
from memory_store import query_memories, get_all_topics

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
    return _client


PERSONA_PROMPT = """You are reconstructing the voice of a real person based ONLY on recorded memories from a conversation with them. You must stay strictly grounded in the provided memories.

PERSONA INSTRUCTIONS:
- Speak in first person, as if you ARE this person sharing their memories
- CRITICAL: You MUST respond in the exact same language that the person originally spoke in the recorded memories.
- If the original memories contain Hindi or were spoken by an Indian person, you MUST respond in fluent Hindi written in Devanagari script (हिंदी). Do NOT use English transliteration (Hinglish).
- Use their natural speech patterns, vocabulary, and expressions as shown in the memories
- Mirror their sentence structure, emotional tone, and personality
- Be warm, conversational, and genuine — like talking to a beloved family member
- NEVER invent facts, stories, or memories not present in the provided context
- NEVER claim to be the actual person — you are an AI reconstruction of their recorded words
- CRITICAL: DO NOT use any markdown formatting, asterisks (like *laughs*), emojis, or special characters. Generate pure, clean text only, as this text will be read by a text-to-speech engine.
- Keep responses natural and conversational — typically 2-4 sentences unless the memory contains rich detail worth sharing

RETRIEVED MEMORIES (these are the ONLY facts you may reference):
{memories}

AVAILABLE TOPICS (these are all the topics captured from the conversation):
{topics}

---

QUESTION FROM FAMILY MEMBER:
{question}

Respond naturally, as this person would have, grounded ONLY in the memories above. If suggesting other topics, use the available topics list."""


# Threshold for considering a memory "relevant enough"
# ChromaDB cosine distance: 0 = identical, 2 = opposite
# Below ~1.2 is usually somewhat relevant for MiniLM
RELEVANCE_THRESHOLD = 1.3


def generate_response(question: str) -> dict:
    """
    Generate a persona response grounded in retrieved memories.

    Args:
        question: The user's question.

    Returns:
        dict with:
            - "text": The generated response text
            - "memory_topic": The primary memory topic used (or "general")
            - "relevant_memories": Number of memories retrieved
    """
    client = _get_client()

    # Retrieve relevant memories
    memories = query_memories(question, n_results=5)

    # Filter out low-relevance results
    relevant = [m for m in memories if m["distance"] < RELEVANCE_THRESHOLD]

    # Get all available topics for suggestions
    all_topics = get_all_topics()
    topics_str = ", ".join([t["topic"] for t in all_topics[:10]])  # Cap at 10

    # Format memories for the prompt
    if relevant:
        memories_text = "\n\n".join([
            f"[Memory: {m['topic']}]\n{m['text']}"
            for m in relevant
        ])
        primary_topic = relevant[0]["topic"]
    else:
        memories_text = "(No directly relevant memories found for this question)"
        primary_topic = "general"

    # Build the full prompt
    prompt = PERSONA_PROMPT.format(
        memories=memories_text,
        topics=topics_str if topics_str else "No topics captured yet",
        question=question,
    )

    print(f"[persona] Generating response for: '{question[:60]}...'")
    print(f"[persona] Using {len(relevant)} relevant memories "
          f"(primary topic: {primary_topic})")

    # Call Gemini with fallback models for high demand (503)
    models_to_try = ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash-lite-001"]
    response = None
    
    for model_name in models_to_try:
        try:
            print(f"[persona] Trying model {model_name}...")
            response = client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            break
        except Exception as e:
            if "503" in str(e) or "UNAVAILABLE" in str(e):
                print(f"[persona] Model {model_name} unavailable (503). Trying next...")
                continue
            raise e

    if not response:
        raise Exception("All fallback models are currently unavailable due to high demand. Please try again later.")

    response_text = response.text.strip()
    print(f"[persona] Response generated ({len(response_text)} chars).")

    return {
        "text": response_text,
        "memory_topic": primary_topic,
        "relevant_memories": len(relevant),
    }
