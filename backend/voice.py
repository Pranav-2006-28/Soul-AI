"""
voice.py — Dual-engine voice cloning and text-to-speech.

Primary engine  : Coqui XTTS-v2  (free, local, CPU — from backup_v1)
Fallback engine : ElevenLabs API  (cloud, requires ELEVENLABS_API_KEY)

The module tries XTTS-v2 first. If it is unavailable (not installed or failed
to load), it automatically falls back to ElevenLabs.  If neither is available,
synthesize() returns None and the app continues text-only.

Windows fix: patches torchaudio.load to use soundfile instead of the broken
torchcodec backend (restored from backup_v1).
"""

from __future__ import annotations

import os
import sys
import io
import uuid
import time
import requests
from dotenv import load_dotenv

load_dotenv()

# ---------------------------------------------------------------------------
# Windows encoding fix: Force UTF-8 stdout/stderr so TTS library Unicode
# output doesn't crash with 'charmap' codec errors
# ---------------------------------------------------------------------------
if sys.platform == "win32":
    try:
        sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
        sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")
    except Exception:
        pass  # Already wrapped or not a real tty

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------
VOICE_SAMPLES_DIR = os.path.join(os.path.dirname(__file__), "data", "voice_samples")
STATIC_DIR        = os.path.join(os.path.dirname(__file__), "static")
VOICE_ID_FILE_PREFIX = os.path.join(os.path.dirname(__file__), "data", "elevenlabs_voice_id_")

def get_voice_samples_dir(person_id: str) -> str:
    """Get the isolated directory for a specific person's voice samples."""
    path = os.path.join(VOICE_SAMPLES_DIR, person_id)
    os.makedirs(path, exist_ok=True)
    return path

def get_voice_id_file(person_id: str) -> str:
    """Get the cached ElevenLabs voice ID file for a person."""
    return f"{VOICE_ID_FILE_PREFIX}{person_id}.txt"

# How long (seconds) to keep generated audio files before cleanup
AUDIO_TTL_SECONDS = 3600  # 1 hour


# ---------------------------------------------------------------------------
# Windows / torchaudio fix  (from backup_v1)
# Must be applied BEFORE importing anything from TTS
# ---------------------------------------------------------------------------
def _apply_torchaudio_patch() -> bool:
    """
    Patch torchaudio.load to use soundfile on Windows where the default
    torchcodec backend may be broken.  Returns True if patch was applied.
    """
    try:
        import torchaudio
        import soundfile as sf
        import torch

        def _patched_load(filepath, **kwargs):
            audio, sr = sf.read(filepath, dtype="float32")
            if len(audio.shape) > 1:
                audio = audio.mean(axis=1)          # stereo → mono
            return torch.from_numpy(audio).unsqueeze(0), sr

        torchaudio.load = _patched_load
        return True
    except ImportError:
        return False


_PATCH_APPLIED = _apply_torchaudio_patch()


# ---------------------------------------------------------------------------
# XTTS-v2 (primary engine) — lazy singleton
# ---------------------------------------------------------------------------
_xtts           = None   # TTS instance
_xtts_available = False  # True once model loaded successfully
_xtts_checked   = False  # Ensures we only attempt load once


def _ensure_xtts_loaded():
    """
    Lazy-load the Coqui XTTS-v2 model (first call downloads ~2 GB).
    Subsequent calls return immediately from cache.
    """
    global _xtts, _xtts_available, _xtts_checked
    if _xtts_checked:
        return _xtts

    _xtts_checked = True
    try:
        from TTS.api import TTS
        print("[voice] Loading XTTS-v2 model (first run may download ~2 GB)...")
        _xtts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
        _xtts_available = True
        print("[voice] ✅ XTTS-v2 model loaded successfully (CPU - fallback due to cuDNN crash).")
    except ImportError:
        print("[voice] ⚠️  Coqui TTS not installed — XTTS-v2 disabled.")
        print("[voice]    Install: pip install coqui-tts")
        _xtts_available = False
    except Exception as e:
        print(f"[voice] ⚠️  XTTS-v2 failed to load: {e}")
        print("[voice]    Falling back to ElevenLabs if available.")
        _xtts_available = False

    return _xtts


# ---------------------------------------------------------------------------
# Shared helpers
# ---------------------------------------------------------------------------

def is_available() -> bool:
    """Return True if at least one TTS engine is configured/installed."""
    # Check ElevenLabs key first (fast — no model load)
    if os.getenv("ELEVENLABS_API_KEY"):
        return True
    # Check Coqui TTS importability (fast — no model load)
    try:
        import TTS  # noqa: F401
        return True
    except ImportError:
        return False


def get_active_engine() -> str:
    """
    Return which engine would be used.
    'xtts'       — Coqui XTTS-v2 (local)
    'elevenlabs' — ElevenLabs API
    'none'       — No engine available
    """
    try:
        import TTS  # noqa: F401
        return "xtts"
    except ImportError:
        pass
    if os.getenv("ELEVENLABS_API_KEY"):
        return "elevenlabs"
    return "none"


def get_voice_samples(person_id: str) -> list[str]:
    """Return all voice sample paths for a person (for XTTS-v2 multi-clip)."""
    dir_path = get_voice_samples_dir(person_id)
    samples = []
    for fname in sorted(os.listdir(dir_path)):
        if fname.endswith((".wav", ".mp3", ".flac", ".ogg")):
            samples.append(os.path.join(dir_path, fname))
    return samples

def get_voice_sample(person_id: str) -> str | None:
    """Return the path to the first saved voice sample for a person, or None if absent."""
    samples = get_voice_samples(person_id)
    return samples[0] if samples else None

def delete_person_voice_samples(person_id: str):
    """Delete a person's entire voice samples directory."""
    import shutil
    person_dir = get_voice_samples_dir(person_id)
    if os.path.exists(person_dir):
        try:
            shutil.rmtree(person_dir)
        except Exception as e:
            print(f"[voice] Failed to delete voice samples for {person_id}: {e}")



# ---------------------------------------------------------------------------
# Audio sample preparation (restored from backup_v1 with improvements)
# ---------------------------------------------------------------------------

def extract_voice_sample(audio_path: str, person_id: str, output_name: str = "speaker_sample.wav") -> str:
    """
    Extract 45-60s of clean speech from the full recording.
    Splits into multiple 15-20s clips for XTTS-v2 multi-clip generation.
    Outputs mono WAV at 22 050 Hz — optimal for XTTS-v2.
    """
    from pydub import AudioSegment
    from pydub.silence import detect_nonsilent

    print(f"[voice] Extracting multiple voice samples from: {audio_path}")
    audio = AudioSegment.from_file(audio_path)

    nonsilent_ranges = detect_nonsilent(
        audio,
        min_silence_len=500,
        silence_thresh=-40,
        seek_step=50,
    )

    clean_audio = AudioSegment.empty()
    if not nonsilent_ranges:
        print("[voice] ⚠️  No speech found — using first 10 s.")
        clean_audio = audio[:10_000]
    else:
        for start, end in nonsilent_ranges:
            # Slightly trim edges of non-silent chunks to avoid breath/noise
            chunk = audio[start:end]
            clean_audio += chunk
            if len(clean_audio) > 12_000:
                break
        
        if len(clean_audio) > 12_000:
            clean_audio = clean_audio[:12_000]
        elif len(clean_audio) < 3_000:
            clean_audio = audio[:10_000] # fallback

    clean_audio = clean_audio.set_channels(1).set_frame_rate(22_050)

    person_dir = get_voice_samples_dir(person_id)
    
    # Clear old samples for this person
    for f in os.listdir(person_dir):
        fpath = os.path.join(person_dir, f)
        if os.path.isfile(fpath):
            os.remove(fpath)

    # For XTTS-v2, a single clean 6-12s clip is much better than multiple clips.
    # We will just export the clean audio as a single sample.
    out_path = os.path.join(person_dir, output_name)
    clean_audio.export(out_path, format="wav")
    print(f"[voice] Optimal voice sample saved: {out_path} ({len(clean_audio)/1000:.1f}s)")

    # Invalidate cached ElevenLabs voice ID so it re-uploads the new sample
    voice_id_file = get_voice_id_file(person_id)
    if os.path.exists(voice_id_file):
        os.remove(voice_id_file)

    return out_path


def process_dedicated_voice_sample(audio_path: str, person_id: str, output_name: str = "speaker_sample.wav") -> str:
    """
    Process a user-supplied voice sample.
    Caps at 15 s and converts to mono 22 050 Hz WAV (optimal for XTTS-v2).
    """
    from pydub import AudioSegment

    print(f"[voice] Processing dedicated voice sample: {audio_path}")
    audio = AudioSegment.from_file(audio_path)

    if len(audio) > 12_000:
        print("[voice] Sample > 12 s — truncating to optimal length for XTTS-v2.")
        audio = audio[:12_000]

    # Optimise format
    audio = audio.set_channels(1).set_frame_rate(22_050)

    person_dir = get_voice_samples_dir(person_id)
    output_path = os.path.join(person_dir, output_name)
    audio.export(output_path, format="wav")
    print(f"[voice] Dedicated sample saved: {output_path} ({len(audio)/1000:.1f}s)")

    # Invalidate cached ElevenLabs voice ID
    voice_id_file = get_voice_id_file(person_id)
    if os.path.exists(voice_id_file):
        os.remove(voice_id_file)

    return output_path


# ---------------------------------------------------------------------------
# XTTS-v2 synthesis
# ---------------------------------------------------------------------------
import re

def _clean_text_for_xtts(text: str) -> str:
    """
    Strip out punctuation that causes XTTS-v2 to hallucinate, stutter, 
    or switch to foreign languages (like Chinese).
    """
    # Replace exclamation, question marks, and Hindi Danda with periods for calmer prosody
    cleaned = text.replace("!", ".").replace("?", ".").replace("।", ".").replace("॥", ".")
    
    # Remove markdown artifacts and disruptive characters
    cleaned = re.sub(r'[*_~\[\]()]', '', cleaned)
    
    # Replace newlines with spaces
    cleaned = cleaned.replace("\n", " ").strip()
    
    # Lowercase text
    cleaned = cleaned.lower()
    
    # If the text is meant for Hindi or Arabic/Urdu, completely strip any remaining A-Z letters
    # XTTS will severely hallucinate if it hits Latin characters while in hi/ar language mode.
    if any("\u0900" <= c <= "\u097F" for c in cleaned) or any("\u0600" <= c <= "\u06FF" for c in cleaned):
        cleaned = re.sub(r'[a-z]', '', cleaned)
        
    # Reduce multiple consecutive periods to a single period
    cleaned = re.sub(r'\.{2,}', '.', cleaned)
    
    return cleaned

def _xtts_synthesize(text: str, person_id: str, language: str = "en") -> str | None:
    """Synthesise text using Coqui XTTS-v2 (local). Returns filename or None."""
    tts = _ensure_xtts_loaded()
    if tts is None or not _xtts_available:
        return None

    if language == "mr":
        print("[voice] ⚠️ Marathi detected — unsupported by XTTS. Providing text-only response.")
        return None
        
    text = _clean_text_for_xtts(text)

    speaker_wavs = get_voice_samples(person_id)
    if not speaker_wavs:
        print("[voice] No voice sample — skipping XTTS synthesis.")
        return None

    # Auto-detect Devanagari (Hindi) or Arabic (Urdu) to prevent robot English accent/hallucinations
    if language != "mr":
        if any("\u0900" <= c <= "\u097F" for c in text):
            language = "hi"
        elif any("\u0600" <= c <= "\u06FF" for c in text):
            language = "ar"

    os.makedirs(STATIC_DIR, exist_ok=True)
    filename    = f"response_{uuid.uuid4().hex[:12]}.wav"
    output_path = os.path.join(STATIC_DIR, filename)

    print(f"[voice] XTTS-v2: synthesising {len(text)} chars (lang={language}) using {len(speaker_wavs)} samples...")
    t0 = time.time()
    try:
        # Use split_sentences=False for short responses to improve prosody
        split_sentences = len(text) > 150
        tts.tts_to_file(
            text=text,
            speaker_wav=speaker_wavs,
            language=language,
            file_path=output_path,
            split_sentences=split_sentences
        )
        elapsed = time.time() - t0
        print(f"[voice] ✅ XTTS audio saved: {filename} (Took {elapsed:.2f}s)")
        return filename
    except Exception as e:
        print(f"[voice] ❌ XTTS synthesis failed: {e}")
        return None


# ---------------------------------------------------------------------------
# ElevenLabs synthesis (fallback)
# ---------------------------------------------------------------------------

def _get_or_create_elevenlabs_voice_id(person_id: str) -> str | None:
    """Upload sample to ElevenLabs to create an instant voice clone. Caches ID."""
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        return None

    # Return cached voice ID if available
    voice_id_file = get_voice_id_file(person_id)
    if os.path.exists(voice_id_file):
        with open(voice_id_file, "r") as f:
            vid = f.read().strip()
            if vid:
                return vid

    speaker_wav = get_voice_sample(person_id)
    if not speaker_wav:
        print("[voice] No voice sample for ElevenLabs upload.")
        return None

    print("[voice] Uploading voice sample to ElevenLabs...")
    url     = "https://api.elevenlabs.io/v1/voices/add"
    headers = {"xi-api-key": api_key}
    data    = {"name": "SoulVoice", "description": "Cloned voice for Digital Soul"}

    with open(speaker_wav, "rb") as audio_file:
        files    = [("files", (os.path.basename(speaker_wav), audio_file, "audio/wav"))]
        response = requests.post(url, headers=headers, data=data, files=files)

    if response.status_code == 200:
        voice_id = response.json().get("voice_id")
        os.makedirs(os.path.dirname(voice_id_file), exist_ok=True)
        with open(voice_id_file, "w") as f:
            f.write(voice_id)
        print(f"[voice] ✅ ElevenLabs Voice ID created: {voice_id}")
        return voice_id
    else:
        print(f"[voice] ❌ ElevenLabs voice creation failed: {response.text}")
        return None


def _elevenlabs_synthesize(text: str, person_id: str, language: str = "en") -> str | None:
    """Synthesise text using ElevenLabs API. Returns filename or None."""
    api_key = os.getenv("ELEVENLABS_API_KEY")
    if not api_key:
        return None

    voice_id = _get_or_create_elevenlabs_voice_id(person_id)
    if not voice_id:
        return None

    print(f"[voice] ElevenLabs: synthesising {len(text)} chars...")
    url     = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
    headers = {
        "xi-api-key":   api_key,
        "Content-Type": "application/json",
    }
    payload = {
        "text":     text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability":        0.5,
            "similarity_boost": 0.75,
        },
    }
    response = requests.post(url, headers=headers, json=payload)

    if response.status_code == 200:
        os.makedirs(STATIC_DIR, exist_ok=True)
        filename    = f"response_{uuid.uuid4().hex[:12]}.wav"
        output_path = os.path.join(STATIC_DIR, filename)
        with open(output_path, "wb") as f:
            f.write(response.content)
        print(f"[voice] ✅ ElevenLabs audio saved: {filename}")
        return filename
    else:
        print(f"[voice] ❌ ElevenLabs synthesis failed: {response.text}")
        return None


# ---------------------------------------------------------------------------
# Public synthesize() — XTTS-v2 first, ElevenLabs fallback
# ---------------------------------------------------------------------------

def synthesize(text: str, person_id: str, language: str = "en") -> str | None:
    """
    Synthesise text using the best available engine.

    Priority:
      1. Coqui XTTS-v2  (local, free)
      2. ElevenLabs API  (cloud, requires API key)

    Returns:
        The filename of the generated WAV (served from /static/), or None.
    """
    if not is_available():
        print("[voice] No TTS engine available — returning text only.")
        return None

    # --- Try XTTS-v2 first ---
    result = _xtts_synthesize(text, person_id, language)
    if result:
        return result

    # --- Fall back to ElevenLabs ---
    print("[voice] XTTS-v2 unavailable — trying ElevenLabs...")
    result = _elevenlabs_synthesize(text, person_id, language)
    if result:
        return result

    print("[voice] All TTS engines failed. Returning text-only.")
    return None


# ---------------------------------------------------------------------------
# Audio file cleanup
# ---------------------------------------------------------------------------

def cleanup_old_audio(ttl_seconds: int = AUDIO_TTL_SECONDS) -> int:
    """
    Delete generated audio files older than ttl_seconds from the static dir.
    Returns the number of files deleted.
    """
    if not os.path.isdir(STATIC_DIR):
        return 0

    now     = time.time()
    deleted = 0
    for fname in os.listdir(STATIC_DIR):
        if not fname.startswith("response_"):
            continue
        fpath = os.path.join(STATIC_DIR, fname)
        try:
            if now - os.path.getmtime(fpath) > ttl_seconds:
                os.remove(fpath)
                deleted += 1
        except OSError:
            pass

    if deleted:
        print(f"[voice] Cleaned up {deleted} old audio file(s).")
    return deleted
