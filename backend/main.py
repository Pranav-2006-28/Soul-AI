"""
main.py — FastAPI application for Digital Soul (Multi-person).
"""

import os
import shutil
import asyncio
import glob
import uuid
from concurrent.futures import ThreadPoolExecutor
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
from memory_store import add_memories, query_memories, get_all_topics, get_memory_count, delete_person_collection
from persona import generate_response
from voice import (
    extract_voice_sample,
    process_dedicated_voice_sample,
    synthesize,
    is_available as voice_is_available,
    get_active_engine,
    cleanup_old_audio,
    delete_person_voice_samples,
    VOICE_SAMPLES_DIR,
)

import db

# --- Thread pool for CPU-bound background work ---
_executor = ThreadPoolExecutor(max_workers=2)

# --- Paths ---
RAW_AUDIO_DIR = os.path.join(os.path.dirname(__file__), "data", "raw_audio")
STATIC_DIR    = os.path.join(os.path.dirname(__file__), "static")
PHOTOS_DIR    = os.path.join(STATIC_DIR, "photos")

# Ensure directories exist
os.makedirs(RAW_AUDIO_DIR, exist_ok=True)
os.makedirs(STATIC_DIR,    exist_ok=True)
os.makedirs(PHOTOS_DIR,    exist_ok=True)

# Track upload statuses in memory
upload_statuses = {} # Dict[str, dict] -> { "status": "...", "error": "..." }

# --- Lifespan ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Clean up stale generated audio from previous sessions
    try:
        removed = cleanup_old_audio()
        if removed:
            print(f"[main] Cleaned up {removed} old audio file(s) on startup.")
    except Exception:
        pass

    print(f"[main] Active TTS engine: {get_active_engine()}")
    yield
    _executor.shutdown(wait=False)
    print("[main] Shutting down.")

# --- FastAPI app ---
app = FastAPI(
    title="Digital Soul API",
    description="Multi-Person AI-powered memory preservation",
    version="2.0.0",
    lifespan=lifespan,
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   
        "http://localhost:3000",   
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve generated audio files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

# --- Background processing pipeline ---
def _run_pipeline_sync(person_id: str, audio_path: str, dedicated_voice_path: str | None):
    try:
        person = db.get_person(person_id)
        if not person:
            return

        collection_name = person["memory_collection_name"]
        upload_statuses[person_id] = {"status": "transcribing", "error": None}

        # Step 1: Transcribe
        print(f"[pipeline] Person {person_id}: Transcribing...")
        result = transcribe_audio(audio_path)
        transcript = result["text"]
        
        # Step 2: Chunk memories
        upload_statuses[person_id]["status"] = "chunking"
        print(f"[pipeline] Person {person_id}: Chunking...")
        chunks = chunk_transcript(transcript)

        # Step 3: Embed and store
        upload_statuses[person_id]["status"] = "embedding"
        print(f"[pipeline] Person {person_id}: Embedding...")
        count = add_memories(collection_name, chunks)
        
        db.update_person_memory_count(person_id, count)

        # Step 4: Extract voice sample
        upload_statuses[person_id]["status"] = "extracting_voice"
        print(f"[pipeline] Person {person_id}: Preparing voice sample...")
        try:
            if dedicated_voice_path and os.path.exists(dedicated_voice_path):
                voice_path = process_dedicated_voice_sample(dedicated_voice_path, person_id)
            else:
                voice_path = extract_voice_sample(audio_path, person_id)
            db.update_person_voice_sample(person_id, voice_path)
        except Exception as e:
            print(f"[pipeline] Voice extraction failed (non-fatal): {e}")

        upload_statuses[person_id]["status"] = "ready"
        print(f"[pipeline] ✅ Pipeline complete for {person_id}!")

    except Exception as e:
        upload_statuses[person_id] = {"status": "error", "error": str(e)}
        print(f"[pipeline] ❌ Pipeline failed: {e}")
        import traceback
        traceback.print_exc()

async def process_audio_pipeline(person_id: str, audio_path: str, dedicated_voice_path: str | None = None):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(_executor, _run_pipeline_sync, person_id, audio_path, dedicated_voice_path)

# --- Endpoints ---

@app.get("/health")
async def health_check():
    return {
        "status": "ok",
        "voice_available": voice_is_available(),
        "active_engine": get_active_engine(),
    }

@app.get("/people")
async def list_people():
    people = db.get_all_people()
    return {"people": people}

@app.post("/people")
async def create_person(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    voice_sample: UploadFile | None = File(None),
    photo: UploadFile | None = File(None),
    name: str = Form(...),
    nickname: str | None = Form(None),
    relationship: str | None = Form(None),
):
    if not file.filename:
        raise HTTPException(400, "No file provided")

    allowed_extensions = {".wav", ".mp3", ".m4a", ".ogg", ".flac", ".webm", ".mp4"}
    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in allowed_extensions:
        raise HTTPException(400, f"Unsupported file type: {ext}")

    photo_url = None
    if photo and photo.filename:
        p_ext = os.path.splitext(photo.filename)[1].lower()
        if p_ext in {".png", ".jpg", ".jpeg", ".webp", ".gif"}:
            photo_filename = f"photo_{uuid.uuid4()}{p_ext}"
            photo_path = os.path.join(PHOTOS_DIR, photo_filename)
            try:
                with open(photo_path, "wb") as f:
                    p_content = await photo.read()
                    f.write(p_content)
                photo_url = f"/static/photos/{photo_filename}"
            except Exception as e:
                print(f"[upload] Failed to save photo: {e}")

    person_id = db.create_person(name, photo_url, nickname, relationship)
    upload_statuses[person_id] = {"status": "uploading", "error": None}

    # Save audio
    audio_path = os.path.join(RAW_AUDIO_DIR, f"{person_id}_recording{ext}")
    try:
        with open(audio_path, "wb") as f:
            content = await file.read()
            f.write(content)
    except Exception as e:
        raise HTTPException(500, f"Failed to save file: {e}")

    # Save dedicated voice sample
    dedicated_voice_path = None
    if voice_sample and voice_sample.filename:
        v_ext = os.path.splitext(voice_sample.filename)[1].lower()
        if v_ext in allowed_extensions:
            dedicated_voice_path = os.path.join(RAW_AUDIO_DIR, f"{person_id}_dedicated{v_ext}")
            try:
                with open(dedicated_voice_path, "wb") as f:
                    v_content = await voice_sample.read()
                    f.write(v_content)
            except Exception as e:
                print(f"[upload] Failed to save dedicated voice: {e}")
                dedicated_voice_path = None

    background_tasks.add_task(process_audio_pipeline, person_id, audio_path, dedicated_voice_path)
    return {"message": "Upload successful", "person_id": person_id, "name": name}

@app.get("/people/{person_id}/status")
async def get_person_status(person_id: str):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    status_info = upload_statuses.get(person_id, {"status": "ready" if person["memory_count"] > 0 else "idle", "error": None})
    return status_info

@app.delete("/people/{person_id}")
async def delete_person(person_id: str):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    
    # Clean up ChromaDB
    delete_person_collection(person["memory_collection_name"])
    
    # Clean up voice samples
    delete_person_voice_samples(person_id)
    
    # Delete from DB
    db.delete_person(person_id)
    
    return {"message": "Person deleted"}

@app.get("/people/{person_id}/chat")
async def get_chat_history(person_id: str):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    messages = db.get_messages(person_id)
    return {"messages": messages}

@app.post("/people/{person_id}/ask")
async def ask_question(person_id: str, body: dict):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")

    question = body.get("question", "").strip()
    if not question:
        raise HTTPException(400, "Question is required")

    # Add user message to DB
    db.add_message(person_id, True, question)

    # Fetch recent chat history (excluding the question we just added, or including it? It's fine to exclude it since it's passed as 'question')
    # Actually, get_messages returns all, let's fetch them
    messages = db.get_messages(person_id)
    
    try:
        result = generate_response(
            person["memory_collection_name"], 
            question, 
            chat_history=messages[:-1],
            nickname=person.get("nickname"),
            relationship=person.get("relationship")
        )
        
        audio_filename = None
        try:
            audio_filename = synthesize(result["text"], person_id)
        except Exception as e:
            print(f"[ask] Voice synthesis failed: {e}")

        audio_url = f"/static/{audio_filename}" if audio_filename else None
        
        # Add AI response to DB
        db.add_message(person_id, False, result["text"], audio_url)

        return {
            "text": result["text"],
            "audio_url": audio_url,
            "memory_topic": result["memory_topic"],
            "relevant_memories": result["relevant_memories"],
        }
    except Exception as e:
        print(f"[ask] Error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(500, f"Failed to generate response: {e}")

@app.post("/people/{person_id}/ask-voice")
async def ask_question_voice(person_id: str, file: UploadFile = File(...)):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")

    if not file.filename:
        raise HTTPException(400, "No file provided")

    ext = os.path.splitext(file.filename)[1].lower()
    temp_path = os.path.join(RAW_AUDIO_DIR, f"temp_{person_id}_q{ext}")
    
    try:
        with open(temp_path, "wb") as f:
            content = await file.read()
            f.write(content)
            
        transcribe_result = transcribe_audio(temp_path)
        question_text = transcribe_result["text"].strip()
        os.remove(temp_path)

        if not question_text:
            return {
                "transcribed_question": "",
                "text": "I didn't quite catch that. Could you repeat?",
                "audio_url": None,
                "memory_topic": "None",
                "relevant_memories": 0,
            }
            
        # Log User Voice Message text with [VOICE] marker so frontend hides the messy transcript
        db.add_message(person_id, True, f"[VOICE] {question_text}")

        # Fetch recent chat history
        messages = db.get_messages(person_id)
        
        result = generate_response(
            person["memory_collection_name"], 
            question_text, 
            chat_history=messages[:-1],
            nickname=person.get("nickname"),
            relationship=person.get("relationship")
        )

        audio_filename = None
        try:
            audio_filename = synthesize(result["text"], person_id)
        except Exception as e:
            print(f"[ask-voice] Voice synthesis failed: {e}")

        audio_url = f"/static/{audio_filename}" if audio_filename else None

        db.add_message(person_id, False, result["text"], audio_url)

        return {
            "transcribed_question": f"[VOICE] {question_text}",
            "text": result["text"],
            "audio_url": audio_url,
            "memory_topic": result["memory_topic"],
            "relevant_memories": result["relevant_memories"],
        }
    except Exception as e:
        print(f"[ask-voice] Error: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(500, f"Failed to process voice question: {e}")

@app.get("/people/{person_id}/memories")
async def list_memories(person_id: str):
    person = db.get_person(person_id)
    if not person:
        raise HTTPException(404, "Person not found")
    topics = get_all_topics(person["memory_collection_name"])
    return {
        "count": len(topics),
        "topics": topics,
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
