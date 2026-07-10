<div align="center">
  
# 🌌 Soul AI (Digital Soul Preservation)

An advanced conversational AI application designed to digitally preserve the memories, voice, and persona of individuals. Speak naturally with a reconstructed digital soul that responds in their original voice, language, and emotional tone, grounded entirely in their real memories.

</div>

---

## 🌟 Key Features

- **🎙️ Voice-to-Voice Interaction:** Speak to the digital soul using your microphone. The system transcribes your speech and synthesizes a response in the preserved person's exact voice.
- **🧠 Memory Retrieval (RAG):** Uses a Vector Database to instantly recall relevant stories, opinions, and facts from the person's uploaded memory bank.
- **🗣️ Authentic Persona Engine:** Powered by Gemini 2.5 Flash, the AI dynamically adopts the language, warmth, and personality traits of the individual, ensuring responses never feel "robotic".
- **🎨 Glassmorphism UI:** A highly polished, modern, and dark-mode native React interface featuring ambient glows and micro-animations for an immersive experience.
- **🌐 Dual TTS Engine:** Seamlessly switches between local, free voice cloning (Coqui XTTS-v2) and ultra-realistic cloud synthesis (ElevenLabs API).

## 🛠️ Technology Stack

### Frontend (User Interface)
- **Framework:** React + TypeScript (Vite)
- **Styling:** Vanilla CSS (Custom Design System, Glassmorphism, CSS Variables)
- **Audio Handling:** Native MediaRecorder API & Web Audio API

### Backend (AI & Logic)
- **Server:** FastAPI (Python)
- **Database:** SQLite (Relational metadata) & ChromaDB (Vector embeddings for memories)
- **Speech-to-Text (STT):** Faster-Whisper
- **Text-to-Speech (TTS):** Coqui XTTS-v2 (Local) / ElevenLabs API (Cloud)
- **LLM Engine:** Google Gemini (genai SDK)

## 🚀 Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- [ElevenLabs API Key](https://elevenlabs.io/) (Optional, for premium voice cloning)
- [Google Gemini API Key](https://aistudio.google.com/) (Required for persona generation)

### 1. Backend Setup

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Create environment variables
echo "GEMINI_API_KEY=your_key_here" > .env
echo "ELEVENLABS_API_KEY=your_key_here" >> .env

# Run the FastAPI server
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 2. Frontend Setup

Open a new terminal window:

```bash
cd frontend

# Install dependencies
npm install

# Start the development server
npm run dev
```

Visit `http://localhost:5173` in your browser.

## 🔒 Data Sovereignty & Architecture

Soul AI is designed with a strict **Local-First Data Architecture** to guarantee absolute privacy and security for all uploaded identities, memories, and biometric data. 

- **Local Vector & Relational Storage:** All conversational metadata (SQLite) and semantic memory embeddings (ChromaDB) are processed and housed entirely within the local `backend/data/` volume. 
- **Biometric & Audio Isolation:** To comply with strict data privacy standards, all raw audio recordings, reference voice samples, and generated TTS artifacts are explicitly isolated and excluded from version control. 
- **Zero-Leakage Guarantee:** No personal data, memories, or voice clones are ever committed to public repositories, ensuring that highly sensitive personal identities remain fully sovereign to the host machine.

---
*Built with care for preserving what matters most.*
