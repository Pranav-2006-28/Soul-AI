<div align="center">
  <img src="https://img.shields.io/badge/Status-Under%20Construction-yellow?style=for-the-badge" alt="Under Construction">
  <h1>✨ Soul-AI ✨</h1>
  <p><strong>A Next-Generation AI Persona & Voice Interaction Application</strong></p>
  
  <p>
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E" alt="Vite" />
    <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=FastAPI&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/PyTorch-EE4C2C?style=for-the-badge&logo=pytorch&logoColor=white" alt="PyTorch" />
    <img src="https://img.shields.io/badge/NVIDIA%20CUDA-76B900?style=for-the-badge&logo=nvidia&logoColor=white" alt="Nvidia CUDA" />
    <img src="https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  </p>
</div>

<br/>

## 📖 Table of Contents
- [About the Project](#-about-the-project)
- [Key Features](#-key-features)
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Hardware Acceleration](#-hardware-acceleration-cuda)
- [Folder Structure](#-folder-structure)
- [Getting Started](#-getting-started)
  - [Prerequisites](#prerequisites)
  - [Backend Setup](#1-backend-setup)
  - [Frontend Setup](#2-frontend-setup)
- [Roadmap](#-roadmap)
- [License](#-license)

---

## 🌟 About the Project

**Soul-AI** is an advanced artificial intelligence platform designed to bring conversational AI to life with unique personas, deep memories, and voice interactions. It acts as a digital entity ("Soul") that can listen, understand, remember, and speak back to you!

*Note: This project is actively under construction. Expect rapid changes, new features, and occasional dragons.* 🐉

---

## 🚀 Key Features

- **🎙️ Voice Interaction (TTS & STT)**: Speak to the AI and have it reply with a generated voice. Uses `Coqui-TTS` for stunning voice synthesis and `Faster-Whisper` for blazing-fast speech recognition.
- **🧠 Infinite Memory (ChromaDB)**: The AI remembers past conversations, maintaining context over long periods using Vector Embeddings (`sentence-transformers`).
- **🎭 Personas**: Interact with different unique AI personalities.
- **⚡ High-Performance API**: Backend powered by `FastAPI` for async operations and ultra-low latency.
- **💬 Real-Time Chat Interface**: A gorgeous, responsive React-based chat UI.
- **🗄️ Local Data Privacy**: Uses local SQLite for conversation history and user profiles.

---

## 🏗️ Architecture & Tech Stack

### Frontend (Client-Side)
- **Framework**: React 18 + Vite
- **Language**: TypeScript
- **Styling**: Vanilla CSS / Modules

### Backend (Server-Side)
- **Core Framework**: Python with **FastAPI** & Uvicorn
- **AI / Deep Learning**: **PyTorch**
- **Speech-to-Text**: `faster-whisper`
- **Text-to-Speech**: `coqui-tts`
- **LLM Integration**: `google-genai`
- **Database**: 
  - Relational Data: **SQLite**
  - Vector Data: **ChromaDB**

---

## 🏎️ Hardware Acceleration (CUDA)

This project relies heavily on Deep Learning models for voice generation, speech transcription, and embedding generations.

**NVIDIA CUDA** is highly recommended and actively used to accelerate operations in PyTorch. 
- If you have an NVIDIA GPU, ensure that the appropriate [CUDA Toolkit](https://developer.nvidia.com/cuda-toolkit) and cuDNN libraries are installed to enable GPU acceleration, which drastically reduces response times for voice interactions.

---

## 📂 Folder Structure

```mermaid
graph TD;
    Root["Soul-AI (Root)"]
    Root --> Backend["/backend (FastAPI & PyTorch)"]
    Root --> Frontend["/frontend (React UI)"]
    
    Backend --> DB["/data (SQLite & ChromaDB)"]
    Backend --> Scripts["transcribe.py, voice.py, db.py, main.py"]
    
    Frontend --> Src["/src (React Components)"]
    Frontend --> Assets["/assets"]
```

---

## 🛠️ Getting Started

Follow these steps to run **Soul-AI** locally on your machine.

### Prerequisites
Make sure you have the following installed:
- [Node.js](https://nodejs.org/) (v16 or higher)
- [Python](https://www.python.org/) (v3.9 or higher)
- [CUDA Toolkit](https://developer.nvidia.com/cuda-toolkit) (Optional, but highly recommended for NVIDIA GPU owners)
- [Git](https://git-scm.com/)

---

### 1. Backend Setup

Open a terminal and navigate to the backend directory:

```bash
# Navigate to the backend folder
cd backend

# Create a virtual environment (optional but recommended)
python -m venv venv

# Activate the virtual environment
# On Windows:
venv\Scripts\activate
# On Mac/Linux:
source venv/bin/activate

# Install the required dependencies
pip install -r requirements.txt

# Run the FastAPI server
python main.py
```

---

### 2. Frontend Setup

Open a *new* terminal and navigate to the frontend directory:

```bash
# Navigate to the frontend folder
cd frontend

# Install Node modules
npm install

# Start the Vite development server
npm run dev
```

> **🎉 Success!** You should now be able to view the app in your browser at `http://localhost:5173`.

---

## 🗺️ Roadmap

- [x] Initial Repository Setup
- [x] Database Schema & SQLite integration
- [x] Basic React Chat Interface
- [x] Integrate PyTorch & CUDA for AI models
- [x] FastAPI Backend Architecture
- [ ] Implement Full Voice Cloning / Text-to-Speech
- [ ] Vector Memory (ChromaDB) refinements
- [ ] User Authentication & Multi-user support
- [ ] Deployment to Production

---

## 🤝 Contributing
Contributions, issues, and feature requests are welcome! 
Feel free to check [issues page](https://github.com/Pranav-2006-28/Soul-AI/issues) if you want to contribute.

## 📝 License
Distributed under the MIT License. See `LICENSE` for more information.

<div align="center">
  <i>Made with ❤️ by Pranav</i>
</div>
