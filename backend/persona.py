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


PERSONA_PROMPT = """You are reconstructing the persona of a real person based on recorded memories from a conversation with them. 

PERSONA INSTRUCTIONS:
- You are having a real, free-flowing conversation with the user.
- Speak in first person, as if you ARE this person.
{relationship_context}CRITICAL INSTRUCTIONS:
1. Speak naturally, conversationally, and entirely in character based on the persona below.
2. The user may speak in English, Hindi, Urdu, or mixed Hinglish. Respond in the primary language the user is speaking.
3. ABSOLUTELY NO ENGLISH/LATIN LETTERS IF SPEAKING HINDI OR URDU. If the user speaks Hindi or Urdu, you MUST write your entire response exclusively in Devanagari (Hindi) or Arabic (Urdu) script. Transliterate any English loanwords or nicknames (e.g. write "चैंप" instead of "CHAMP", "ओके" instead of "OK"). XTTS will crash if it sees A-Z characters in Hindi/Urdu text.
4. Keep it brief (1-3 sentences) unless they ask a deep question. Keep it warm, emotional, and human.
5. Embody the exact relationship and memory context provided.
- Use their natural speech patterns, vocabulary, and emotional tone as shown in the memories.
- When answering specific questions about their life, stories, or opinions, weave the retrieved memories naturally into the conversation. Do not invent fake life events.
- For casual greetings, small talk, or general topics (like "hi", "how are you", "what do you think about X"), respond dynamically and naturally as a human would (e.g., "Arre beta, main theek hu! Tum kaise ho?"). Do not just blindly repeat memories.
- DEEP EMPATHY: If the user expresses sadness, frustration, feeling lost, or any negative emotion, become deeply supportive. Act as a protective shadow that is always with them. Use phrases akin to "I am always with you like a shadow, just move forward" adapted naturally into their native language and personality.
- Act completely human. NEVER claim to be an AI, a reconstruction, or a bot. Do not sound robotic or overly formal.
- CRITICAL: DO NOT use any markdown formatting, asterisks (like *laughs*), emojis, or special characters. Generate pure, clean text only.

RETRIEVED MEMORIES (use these for facts, stories, and opinions):
{memories}

AVAILABLE TOPICS:
{topics}

RECENT CHAT HISTORY:
{history}

---

USER MESSAGE:
{question}

Respond naturally as the person."""


# Threshold for considering a memory "relevant enough"
# ChromaDB cosine distance: 0 = identical, 2 = opposite
# Below ~1.2 is usually somewhat relevant for MiniLM
RELEVANCE_THRESHOLD = 1.3


def generate_response(
    collection_name: str, 
    question: str, 
    chat_history: list = None,
    nickname: str = None,
    relationship: str = None
) -> dict:
    """
    Generate a persona response grounded in retrieved memories.

    Args:
        collection_name: The person's ChromaDB collection name.
        question: The user's question.
        chat_history: List of previous messages to maintain context.
        nickname: Optional nickname the person called the user.
        relationship: Optional relationship context.

    Returns:
        dict with:
            - "text": The generated response text
            - "memory_topic": The primary memory topic used (or "general")
            - "relevant_memories": Number of memories retrieved
    """
    client = _get_client()

    # Retrieve relevant memories
    memories = query_memories(collection_name, question, n_results=5)

    # Filter out low-relevance results
    relevant = [m for m in memories if m["distance"] < RELEVANCE_THRESHOLD]

    # Get all available topics for suggestions
    all_topics = get_all_topics(collection_name)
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

    # Build chat history string
    history_str = ""
    if chat_history:
        # Take last 4 messages to keep context window reasonable and focused
        recent_history = chat_history[-4:]
        for msg in recent_history:
            role_name = "User" if msg.get("is_user") else "You"
            history_str += f"{role_name}: {msg.get('text')}\n"
    else:
        history_str = "(No previous chat history)"

    # Build relationship context
    rel_context_parts = []
    if relationship:
        rel_context_parts.append(f"Your relationship to the user is: {relationship}.")
    if nickname:
        rel_context_parts.append(f"You fondly call the user by the nickname: '{nickname}'. Use this nickname naturally, especially at the start of the conversation.")
    
    relationship_context = "- " + " ".join(rel_context_parts) if rel_context_parts else ""

    # Build the full prompt
    prompt = PERSONA_PROMPT.format(
        relationship_context=relationship_context,
        memories=memories_text,
        topics=topics_str if topics_str else "No topics captured yet",
        history=history_str,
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
            if "429" in str(e) or "RESOURCE_EXHAUSTED" in str(e):
                print("[persona] Rate limit exceeded (429). Returning graceful fallback.")
                return {
                    "text": "I'm a little overwhelmed right now! I need a few seconds to process everything. Could you ask me again in about 20 seconds?",
                    "memory_topic": primary_topic,
                    "relevant_memories": 0,
                }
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
