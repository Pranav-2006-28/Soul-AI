"""
memory_store.py — ChromaDB + sentence-transformers for memory storage and retrieval.

Uses ChromaDB's built-in SentenceTransformerEmbeddingFunction to automatically
embed text chunks using the all-MiniLM-L6-v2 model (runs locally, ~90MB).
"""

from __future__ import annotations

import os
import chromadb
from chromadb.utils import embedding_functions

# Paths
DATA_DIR = os.path.join(os.path.dirname(__file__), "data", "memory_db")
COLLECTION_NAME = "memories"

# Embedding model — small, fast, runs on CPU
EMBEDDING_MODEL = "all-MiniLM-L6-v2"

# Singleton instances
_client: chromadb.PersistentClient | None = None
_collection = None
_embedding_fn = None


def _get_embedding_fn():
    """Lazy-load the sentence-transformer embedding function."""
    global _embedding_fn
    if _embedding_fn is None:
        print(f"[memory] Loading embedding model '{EMBEDDING_MODEL}'...")
        _embedding_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
            model_name=EMBEDDING_MODEL
        )
        print(f"[memory] Embedding model loaded.")
    return _embedding_fn


def _get_collection():
    """Get or create the ChromaDB collection."""
    global _client, _collection
    if _collection is None:
        os.makedirs(DATA_DIR, exist_ok=True)
        print(f"[memory] Initializing ChromaDB at: {DATA_DIR}")
        _client = chromadb.PersistentClient(path=DATA_DIR)
        _collection = _client.get_or_create_collection(
            name=COLLECTION_NAME,
            embedding_function=_get_embedding_fn(),
            metadata={"hnsw:space": "cosine"},  # Use cosine similarity
        )
        print(f"[memory] Collection '{COLLECTION_NAME}' ready. "
              f"Contains {_collection.count()} memories.")
    return _collection


def add_memories(chunks: list[dict]) -> int:
    """
    Store memory chunks in ChromaDB.

    Args:
        chunks: List of dicts with 'topic', 'text', and 'tags' fields.

    Returns:
        Number of memories stored.
    """
    collection = _get_collection()

    documents = []
    metadatas = []
    ids = []

    for i, chunk in enumerate(chunks):
        doc_id = f"memory_{i:04d}"
        documents.append(chunk["text"])
        metadatas.append({
            "topic": chunk["topic"],
            "tags": ", ".join(chunk.get("tags", [])),
            "index": i,
        })
        ids.append(doc_id)

    if documents:
        # Upsert to handle re-processing gracefully
        collection.upsert(
            documents=documents,
            metadatas=metadatas,
            ids=ids,
        )
        print(f"[memory] Stored {len(documents)} memories in ChromaDB.")

    return len(documents)


def query_memories(question: str, n_results: int = 5) -> list[dict]:
    """
    Find the most relevant memories for a given question.

    Args:
        question: The user's question text.
        n_results: Number of results to return (default 5).

    Returns:
        List of dicts with 'topic', 'text', 'tags', and 'distance' fields,
        sorted by relevance (most relevant first).
    """
    collection = _get_collection()

    if collection.count() == 0:
        print("[memory] No memories stored yet.")
        return []

    # Don't request more results than we have
    actual_n = min(n_results, collection.count())

    results = collection.query(
        query_texts=[question],
        n_results=actual_n,
    )

    memories = []
    if results and results["documents"] and results["documents"][0]:
        for i, doc in enumerate(results["documents"][0]):
            metadata = results["metadatas"][0][i] if results["metadatas"] else {}
            distance = results["distances"][0][i] if results["distances"] else 0
            memories.append({
                "topic": metadata.get("topic", "Unknown"),
                "text": doc,
                "tags": metadata.get("tags", "").split(", ") if metadata.get("tags") else [],
                "distance": round(distance, 4),
            })

    print(f"[memory] Found {len(memories)} relevant memories for: '{question[:50]}...'")
    return memories


def get_all_topics() -> list[dict]:
    """
    Get all stored memory topics.

    Returns:
        List of dicts with 'topic' and 'tags' fields.
    """
    collection = _get_collection()

    if collection.count() == 0:
        return []

    all_data = collection.get(include=["metadatas"])
    topics = []
    seen = set()

    for metadata in all_data["metadatas"]:
        topic = metadata.get("topic", "Unknown")
        if topic not in seen:
            seen.add(topic)
            topics.append({
                "topic": topic,
                "tags": metadata.get("tags", "").split(", ") if metadata.get("tags") else [],
            })

    return topics


def get_memory_count() -> int:
    """Return the total number of stored memories."""
    return _get_collection().count()


def clear_memories():
    """Delete all memories and reset the collection."""
    global _collection
    if _client is not None:
        _client.delete_collection(COLLECTION_NAME)
        _collection = None
        print("[memory] All memories cleared.")
    # Re-create empty collection
    _get_collection()
