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

from voice import synthesize
synthesize('Hello there, testing audio.', language='en')
