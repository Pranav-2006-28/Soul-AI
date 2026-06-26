"""
main.py — FastAPI application for Digital Soul.

Exposes endpoints for:
  - POST /upload     : Upload audio → transcribe → chunk → embed → store
  - POST /ask        : Ask a question → retrieve → generate → synthesize voice
  - GET  /status     : Get current processing status
  - GET  /memories   : List all captured memory topics
  - GET  /health     : Health check
"""

import os
import shutil
import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

# Import pipeline modules
from transcribe import transcribe_audio
from chunk_memories import chunk_transcript
from memory_store import add_memories, query_memories, get_all_topics, get_memory_count
from persona import generate_response
from voice import extract_voice_sample, process_dedicated_voice_sample, synthesize, is_available as voice_is_available

# --- Application state ---
class AppState:
    """Track processing state across requests."""
    def __init__(self):
        self.status = "idle"  # idle | transcribing | chunking | embedding | extracting_voice | ready | error
        self.memory_count = 0
        self.error_message = ""
        self.person_name = "Loved One"
        self.transcript = ""
        self.detected_language = "en"

state = AppState()

# --- Paths ---
RAW_AUDIO_DIR = os.path.join(os.path.dirname(__file__), "data", "raw_audio")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

# Ensure directories exist
os.makedirs(RAW_AUDIO_DIR, exist_ok=True)
os.makedirs(STATIC_DIR, exist_ok=True)


# --- Lifespan ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    # On startup: check if memories already exist
    try:
        state.memory_count = get_memory_count()
        if state.memory_count > 0:
            state.status = "ready"
            print(f"[main] Found {state.memory_count} existing memories. Ready to chat!")
        else:
            print("[main] No existing memories. Waiting for audio upload.")
    except Exception as e:
        print(f"[main] Startup check: {e}")

    yield  # App is running

    print("[main] Shutting down.")


# --- FastAPI app ---
app = FastAPI(
    title="Digital Soul API",
    description="AI-powered memory preservation and persona reconstruction",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS — allow frontend dev server
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite dev server
        "http://localhost:3000",   # Alternative
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve generated audio files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


# --- Background processing pipeline ---
def process_audio_pipeline(audio_path: str, person_name: str, dedicated_voice_path: str = None):
    """
    Full processing pipeline (runs in background):
    1. Transcribe audio
    2. Chunk into memories via Gemini
    3. Embed and store in ChromaDB
    4. Extract or process voice sample
    """
    try:
        state.person_name = person_name

        # Step 1: Transcribe
        state.status = "transcribing"
        print(f"[pipeline] Step 1/4: Transcribing...")
        result = transcribe_audio(audio_path)
        state.transcript = result["text"]
        state.detected_language = result.get("language", "en")
        print(f"[pipeline] Transcript: {len(state.transcript)} chars, "
              f"language: {state.detected_language}")

        # Step 2: Chunk memories
        state.status = "chunking"
        print(f"[pipeline] Step 2/4: Chunking memories via Gemini...")
        chunks = chunk_transcript(state.transcript)
        print(f"[pipeline] Got {len(chunks)} memory chunks.")

        # Step 3: Embed and store
        state.status = "embedding"
        print(f"[pipeline] Step 3/4: Embedding and storing memories...")
        count = add_memories(chunks)
        state.memory_count = count

        # Step 4: Extract or process voice sample
        state.status = "extracting_voice"
        print(f"[pipeline] Step 4/4: Preparing voice sample...")
        try:
            if dedicated_voice_path and os.path.exists(dedicated_voice_path):
                process_dedicated_voice_sample(dedicated_voice_path)
            else:
                extract_voice_sample(audio_path)
        except Exception as e:
            print(f"[pipeline] Voice sample extraction failed (non-fatal): {e}")

        # Done!
        state.status = "ready"
        state.memory_count = get_memory_count()
        print(f"[pipeline] ✅ Pipeline complete! {state.memory_count} memories stored.")

    except Exception as e:
        state.status = "error"
        state.error_message = str(e)
        print(f"[pipeline] ❌ Pipeline failed: {e}")
        import traceback
        traceback.print_exc()


# --- Endpoints ---

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {"status": "ok", "voice_available": voice_is_available()}


@app.get("/status")
async def get_status():
    """Get current processing status."""
    return {
        "state": state.status,
        "memory_count": state.memory_count,
        "person_name": state.person_name,
        "error": state.error_message if state.status == "error" else None,
        "voice_available": voice_is_available(),
        "detected_language": state.detected_language,
    }


@app.post("/upload")
async def upload_audio(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    voice_sample: UploadFile | None = File(None),
    person_name: str = Form("Loved One"),
):
    """
    Upload an audio recording and start the processing pipeline.

    The pipeline runs in the background:
    transcribe → chunk → embed → extract or process voice sample
    """
    # Validate file
    if not file.filename:
        raise HTTPException(400, "No file provided")

    allowed_extensions = {".wav", ".mp3", ".m4a", ".ogg", ".flac", ".webm", ".mp4"}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed_extensions:
        raise HTTPException(
            400,
            f"Unsupported file type: {ext}. "
            f"Allowed: {', '.join(allowed_extensions)}"
        )

    # Check if already processing
    if state.status not in ("idle", "ready", "error"):
        raise HTTPException(409, f"Already processing (status: {state.status})")

    # Save uploaded file
    audio_path = os.path.join(RAW_AUDIO_DIR, f"recording{ext}")
    try:
        with open(audio_path, "wb") as f:
            content = await file.read()
            f.write(content)
        print(f"[upload] Saved audio: {audio_path} ({len(content)} bytes)")
    except Exception as e:
        raise HTTPException(500, f"Failed to save file: {e}")

    # Save dedicated voice sample if provided
    dedicated_voice_path = None
    if voice_sample and voice_sample.filename:
        v_ext = os.path.splitext(voice_sample.filename)[1].lower()
        if v_ext in allowed_extensions:
            dedicated_voice_path = os.path.join(RAW_AUDIO_DIR, f"dedicated_sample{v_ext}")
            try:
                with open(dedicated_voice_path, "wb") as f:
                    v_content = await voice_sample.read()
                    f.write(v_content)
                print(f"[upload] Saved dedicated voice sample: {dedicated_voice_path}")
            except Exception as e:
                print(f"[upload] Failed to save dedicated voice sample: {e}")
                dedicated_voice_path = None

    # Start background processing
    state.status = "transcribing"
    state.error_message = ""
    background_tasks.add_task(process_audio_pipeline, audio_path, person_name, dedicated_voice_path)

    return {
        "message": "Upload successful. Processing started.",
        "filename": file.filename,
        "person_name": person_name,
    }


@app.post("/ask")
async def ask_question(body: dict):
    """
    Ask a question to the digital soul.

    Request body: { "question": "string" }
    Response: { "text": "string", "audio_url": "string|null", "memory_topic": "string" }
    """
    question = body.get("question", "").strip()
    if not question:
        raise HTTPException(400, "Question is required")

    if state.status != "ready":
        raise HTTPException(
            503,
            f"Not ready yet. Current status: {state.status}. "
            "Please upload a recording first."
        )

    try:
        # Generate text response via persona engine
        result = generate_response(question)

        # Synthesize voice (if available)
        audio_filename = None
        try:
            audio_filename = synthesize(
                result["text"],
                language=state.detected_language,
            )
        except Exception as e:
            print(f"[ask] Voice synthesis failed (non-fatal): {e}")

        return {
            "text": result["text"],
            "audio_url": f"/static/{audio_filename}" if audio_filename else None,
            "memory_topic": result["memory_topic"],
            "relevant_memories": result["relevant_memories"],
        }

    except Exception as e:
        print(f"[ask] Error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(500, f"Failed to generate response: {e}")


@app.get("/memories")
async def list_memories():
    """List all captured memory topics."""
    topics = get_all_topics()
    return {
        "count": len(topics),
        "topics": topics,
    }
@app.post("/reset")
async def reset_app():
    """Clear all state and memories to start fresh."""
    global state
    state = AppState()
    
    from memory_store import _get_collection
    try:
        collection = _get_collection()
        if collection:
            # Get all IDs and delete them
            all_data = collection.get()
            if all_data and all_data.get("ids"):
                collection.delete(ids=all_data["ids"])
            print("[main] Reset successful, ChromaDB cleared.")
    except Exception as e:
        print(f"[main] Failed to clear chromadb: {e}")
        
    return {"message": "App reset successfully"}



# --- Run with: uvicorn main:app --reload ---
if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
