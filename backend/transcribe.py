"""
transcribe.py — Faster-Whisper wrapper for audio transcription.

Takes an audio file and returns the full transcript text plus
individual segments with timestamps (useful for voice sample extraction).
"""

from __future__ import annotations

import os
from faster_whisper import WhisperModel

# Use 'base' model for decent accuracy with small footprint.
# Switch to 'small' or 'medium' for better accuracy at cost of speed.
MODEL_SIZE = "base"

# Singleton model instance — loaded once, reused across requests.
_model: WhisperModel | None = None


def _get_model() -> WhisperModel:
    """Lazy-load the Whisper model (downloads on first run)."""
    global _model
    if _model is None:
        print(f"[transcribe] Loading faster-whisper model '{MODEL_SIZE}'...")
        _model = WhisperModel(
            MODEL_SIZE,
            device="cpu",
            compute_type="int8",  # CPU fallback due to cuDNN crashes
        )
        print(f"[transcribe] Model loaded successfully (CPU fallback).")
    return _model


def transcribe_audio(audio_path: str) -> dict:
    """
    Transcribe an audio file using faster-whisper.

    Args:
        audio_path: Path to the audio file (WAV, MP3, etc.)

    Returns:
        dict with:
            - "text": Full transcript as a single string
            - "segments": List of segments with start, end, text
            - "language": Detected language code
            - "language_probability": Confidence of language detection
    """
    if not os.path.exists(audio_path):
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    model = _get_model()

    print(f"[transcribe] Transcribing: {audio_path}")
    segments_gen, info = model.transcribe(
        audio_path,
        beam_size=5,
        vad_filter=True,
        vad_parameters=dict(min_silence_duration_ms=500),
        # Don't force a language — let it auto-detect.
        # This supports mixed-language recordings (e.g., Hindi/English).
    )

    print(f"[transcribe] Detected language: {info.language} "
          f"(probability: {info.language_probability:.2f})")

    segments = []
    full_text_parts = []

    for segment in segments_gen:
        seg_data = {
            "start": round(segment.start, 2),
            "end": round(segment.end, 2),
            "text": segment.text.strip(),
        }
        segments.append(seg_data)
        full_text_parts.append(segment.text.strip())

    full_text = " ".join(full_text_parts)

    print(f"[transcribe] Done. {len(segments)} segments, "
          f"{len(full_text)} characters total.")

    return {
        "text": full_text,
        "segments": segments,
        "language": info.language,
        "language_probability": round(info.language_probability, 2),
    }
