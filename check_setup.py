"""Quick setup checker for Digital Soul project."""
import sys, os, shutil, subprocess

print("=" * 50)
print("DIGITAL SOUL - SETUP CHECK")
print("=" * 50)
print()
print(f"[1] Python: {sys.version.split()[0]}  OK")

results = []

def check(num, name, import_name=None, module=None):
    try:
        if module:
            mod = __import__(module)
        elif import_name:
            mod = __import__(import_name)
        else:
            mod = __import__(name.lower().replace("-", "_"))
        ver = getattr(mod, "__version__", "installed")
        msg = f"[{num}] {name}: {ver}  OK"
        results.append((True, msg))
        print(msg)
    except ImportError:
        msg = f"[{num}] {name}: MISSING"
        results.append((False, msg))
        print(msg)

check(2, "FastAPI", "fastapi")
check(3, "Uvicorn", "uvicorn")
check(4, "python-dotenv", "dotenv")
check(5, "python-multipart", "multipart")
check(6, "faster-whisper", "faster_whisper")
check(7, "sentence-transformers", "sentence_transformers")
check(8, "ChromaDB", "chromadb")
check(9, "google-genai", module="google.genai")
check(10, "pydub", "pydub")
check(11, "PyTorch", "torch")

# Coqui TTS (optional)
try:
    from TTS.api import TTS as _TTS
    msg = "[12] Coqui TTS (voice cloning): OK"
    results.append((True, msg))
    print(msg)
except ImportError:
    msg = "[12] Coqui TTS (voice cloning): NOT INSTALLED (optional - app works without it)"
    results.append((True, msg))  # Not a blocker
    print(msg)

# FFmpeg
ffmpeg_path = shutil.which("ffmpeg")
if ffmpeg_path:
    print("[13] FFmpeg: OK")
    results.append((True, "[13] FFmpeg: OK"))
else:
    print("[13] FFmpeg: MISSING")
    results.append((False, "[13] FFmpeg: MISSING"))

# Gemini API Key
from dotenv import load_dotenv
env_path = os.path.join(os.path.dirname(__file__), "backend", ".env")
load_dotenv(env_path)
key = os.getenv("GEMINI_API_KEY", "")
if key and key != "your_key_here":
    print(f"[14] Gemini API Key: SET ({len(key)} chars)  OK")
    results.append((True, ""))
else:
    print("[14] Gemini API Key: NOT SET")
    results.append((False, "[14] Gemini API Key: NOT SET"))

# Node.js
try:
    node = subprocess.run(["node", "--version"], capture_output=True, text=True)
    print(f"[15] Node.js: {node.stdout.strip()}  OK")
    results.append((True, ""))
except Exception:
    print("[15] Node.js: MISSING")
    results.append((False, "[15] Node.js: MISSING"))

# Frontend node_modules
nm_path = os.path.join(os.path.dirname(__file__), "frontend", "node_modules")
if os.path.isdir(nm_path):
    print("[16] Frontend node_modules: OK")
    results.append((True, ""))
else:
    print("[16] Frontend node_modules: MISSING (run 'npm install' in frontend/)")
    results.append((False, "[16] node_modules missing"))

print()
print("=" * 50)
missing = [msg for ok, msg in results if not ok]
if missing:
    print(f"MISSING {len(missing)} ITEMS:")
    for m in missing:
        print(f"   {m}")
    print()
    print("Install missing packages with:")
    print("   pip install <package-name>")
else:
    print("ALL CHECKS PASSED! Your project is ready to run!")
    print()
    print("Start with:")
    print("   Terminal 1:  cd backend  &&  python main.py")
    print("   Terminal 2:  cd frontend &&  npm run dev")
    print("   Browser:     http://localhost:5173")
print("=" * 50)
