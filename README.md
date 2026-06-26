<div align="center">
  <img src="https://img.shields.io/badge/Status-Under%20Construction-yellow?style=for-the-badge" alt="Under Construction">
  <h1>✨ Soul-AI ✨</h1>
  <p><strong>A Next-Generation AI Persona & Voice Interaction Application</strong></p>
  
  <p>
    <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
    <img src="https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E" alt="Vite" />
    <img src="https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
    <img src="https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
  </p>
</div>

<br/>

## 📖 Table of Contents
- [About the Project](#-about-the-project)
- [Key Features](#-key-features)
- [Architecture & Tech Stack](#-architecture--tech-stack)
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

- **🎙️ Voice Interaction (TTS & STT)**: Speak to the AI and have it reply with a generated voice.
- **🧠 Infinite Memory (ChromaDB)**: The AI remembers past conversations, maintaining context over long periods.
- **🎭 Personas**: Interact with different unique AI personalities.
- **💬 Real-Time Chat Interface**: A gorgeous, responsive React-based chat UI.
- **🗄️ Local Data Privacy**: Uses local SQLite for conversation history and user profiles.

---

## 🏗️ Architecture & Tech Stack

### Frontend (Client-Side)
- **Framework**: React 18 + Vite (Blazing fast builds)
- **Language**: TypeScript (Strict typing for robust code)
- **Styling**: Vanilla CSS / Modules

### Backend (Server-Side)
- **Core**: Python
- **Database**: SQLite (Relational), ChromaDB (Vector DB for AI Memories)
- **AI Modules**: Transcription (`whisper`/Speech-to-text), Text-to-Speech (`TTS`), and Memory Chunking.

---

## 📂 Folder Structure

```mermaid
graph TD;
    Root["Soul-AI (Root)"]
    Root --> Backend["/backend (Python API & AI)"]
    Root --> Frontend["/frontend (React UI)"]
    
    Backend --> DB["/data (SQLite & ChromaDB)"]
    Backend --> Scripts["transcribe.py, voice.py, db.py"]
    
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

# Run the backend server (FastAPI/Flask)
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
