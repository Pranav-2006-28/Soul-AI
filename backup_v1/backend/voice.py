"""
voice.py — Voice cloning and text-to-speech using Coqui XTTS-v2.

Clones a speaker's voice from a short audio sample (6-10 seconds)
and synthesizes new text in that voice. Runs locally on CPU.
"""

from __future__ import annotations

import os
import uuid
from functools import lru_cache

# Force torchaudio to use soundfile instead of broken torchcodec on Windows
import torchaudio
import soundfile as sf
import torch

def _patched_load(filepath, **kwargs):
    # Use soundfile directly
    audio, sr = sf.read(filepath, dtype='float32')
    # If audio is stereo, average it
    if len(audio.shape) > 1:
        audio = audio.mean(axis=1)
    # Convert to torch tensor (channels, time)
    return torch.from_numpy(audio).unsqueeze(0), sr

torchaudio.load = _patched_load
# Data paths
VOICE_SAMPLES_DIR = os.path.join(os.path.dirname(__file__), "data", "voice_samples")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")

# Singleton TTS instance (lazy loaded due to ~2GB model download)
_tts = None
_tts_available = False
_model_loaded = False

def _ensure_model_loaded():
    """
    Lazy-load the XTTS-v2 model.
    First run downloads ~2GB. Subsequent runs load from cache.
    """
    global _tts, _tts_available, _model_loaded
    if _model_loaded:
        return _tts
    
    _model_loaded = True
    try:
        from TTS.api import TTS
        print("[voice] Loading XTTS-v2 model (first run downloads ~2GB)...")
        _tts = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to("cpu")
        _tts_available = True
        print("[voice] XTTS-v2 model loaded successfully.")
    except ImportError:
        print("[voice] WARNING: Coqui TTS not installed. Voice cloning disabled.")
        print("[voice] Install with: pip install coqui-tts")
        _tts_available = False
    except Exception as e:
        print(f"[voice] WARNING: Failed to load XTTS-v2: {e}")
        print("[voice] Voice cloning will be disabled for this session.")
        _tts_available = False
    
    return _tts


def is_available():
    """Check if voice synthesis is potentially available without loading the model."""
    try:
        import TTS
        return True
    except ImportError:
        return False


def get_voice_sample() -> str | None:
    """
    Get the path to the current voice sample file.

    Returns:
        Path to the voice sample WAV file, or None if not found.
    """
    os.makedirs(VOICE_SAMPLES_DIR, exist_ok=True)

    # Look for any WAV file in the voice samples directory
    for f in os.listdir(VOICE_SAMPLES_DIR):
        if f.endswith((".wav", ".mp3", ".flac", ".ogg")):
            return os.path.join(VOICE_SAMPLES_DIR, f)

    return None


def extract_voice_sample(audio_path: str, output_name: str = "speaker_sample.wav") -> str:
    """
    Extract a clean voice sample from the original recording.

    Uses pydub to find and extract a clear segment (6-10 seconds)
    suitable for voice cloning.

    Args:
        audio_path: Path to the original recording.
        output_name: Name for the output sample file.

    Returns:
        Path to the extracted voice sample.
    """
    from pydub import AudioSegment
    from pydub.silence import detect_nonsilent

    print(f"[voice] Extracting voice sample from: {audio_path}")

    audio = AudioSegment.from_file(audio_path)

    # Find non-silent segments (where someone is speaking)
    nonsilent_ranges = detect_nonsilent(
        audio,
        min_silence_len=500,   # 500ms of silence = break
        silence_thresh=-40,     # dBFS threshold
        seek_step=50,
    )

    if not nonsilent_ranges:
        print("[voice] WARNING: No non-silent segments found. Using first 10 seconds.")
        sample = audio[:10000]
    else:
        # Find the longest continuous speech segment
        best_segment = None
        best_duration = 0

        for start_ms, end_ms in nonsilent_ranges:
            duration = end_ms - start_ms
            # We want 6-10 seconds of clear speech
            if 6000 <= duration <= 15000 and duration > best_duration:
                best_segment = (start_ms, end_ms)
                best_duration = duration

        if best_segment:
            start, end = best_segment
            # Cap at 10 seconds
            if end - start > 10000:
                end = start + 10000
            sample = audio[start:end]
            print(f"[voice] Found clean segment: {start / 1000:.1f}s - {end / 1000:.1f}s")
        else:
            # Fall back to the first substantial speech segment
            start, end = nonsilent_ranges[0]
            # Extend to at least 6 seconds if possible
            end = min(start + 10000, len(audio))
            sample = audio[start:end]
            print(f"[voice] Using first speech segment: {start / 1000:.1f}s - {end / 1000:.1f}s")

    # Export as WAV (mono, 22050Hz — optimal for XTTS)
    os.makedirs(VOICE_SAMPLES_DIR, exist_ok=True)
    output_path = os.path.join(VOICE_SAMPLES_DIR, output_name)

    sample = sample.set_channels(1).set_frame_rate(22050)
    sample.export(output_path, format="wav")

    print(f"[voice] Voice sample saved: {output_path} "
          f"({len(sample) / 1000:.1f}s)")

    return output_path


def process_dedicated_voice_sample(audio_path: str, output_name: str = "speaker_sample.wav") -> str:
    """
    Process a dedicated voice sample provided by the user.
    Ensures it is capped at 15 seconds and converted to the optimal format (mono, 22050Hz).
    """
    from pydub import AudioSegment

    print(f"[voice] Processing dedicated voice sample from: {audio_path}")
    audio = AudioSegment.from_file(audio_path)

    # Cap at 15 seconds to prevent extremely large samples which break XTTS
    if len(audio) > 15000:
        print("[voice] Dedicated sample > 15s. Truncating to 15s.")
        audio = audio[:15000]

    os.makedirs(VOICE_SAMPLES_DIR, exist_ok=True)
    output_path = os.path.join(VOICE_SAMPLES_DIR, output_name)

    # Export as WAV (mono, 22050Hz)
    audio = audio.set_channels(1).set_frame_rate(22050)
    audio.export(output_path, format="wav")

    print(f"[voice] Dedicated voice sample saved: {output_path} ({len(audio) / 1000:.1f}s)")
    return output_path


def synthesize(text: str, language: str = "en") -> str | None:
    """
    Synthesize text in the cloned voice.

    Args:
        text: The text to speak.
        language: Language code (default "en").

    Returns:
        Path to the generated audio file, or None if voice synthesis unavailable.
    """
    tts = _ensure_model_loaded()
    if tts is None:
        print("[voice] TTS not available. Skipping synthesis.")
        return None

    # Auto-detect Hindi characters (Devanagari script) to prevent English robot accent
    if any("\u0900" <= c <= "\u097F" for c in text):
        language = "hi"

    speaker_wav = get_voice_sample()
    if speaker_wav is None:
        print("[voice] No voice sample found. Skipping synthesis.")
        return None

    # Generate unique filename
    os.makedirs(STATIC_DIR, exist_ok=True)
    filename = f"response_{uuid.uuid4().hex[:12]}.wav"
    output_path = os.path.join(STATIC_DIR, filename)

    print(f"[voice] Synthesizing {len(text)} chars in cloned voice...")

    try:
        tts.tts_to_file(
            text=text,
            speaker_wav=speaker_wav,
            language=language,
            file_path=output_path,
        )
        print(f"[voice] Audio saved: {output_path}")
        return filename  # Return just the filename (served from /static/)

    except Exception as e:
        print(f"[voice] Synthesis failed: {e}")
        return None
