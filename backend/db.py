import sqlite3
import os
import uuid
from datetime import datetime
from typing import List, Dict, Optional

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
DB_PATH = os.path.join(DATA_DIR, "soul.db")

def get_connection():
    os.makedirs(DATA_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize the database schema if it doesn't exist."""
    conn = get_connection()
    c = conn.cursor()
    
    c.execute('''
        CREATE TABLE IF NOT EXISTS people (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            voice_sample_path TEXT,
            memory_collection_name TEXT NOT NULL,
            memory_count INTEGER DEFAULT 0,
            photo_url TEXT,
            nickname TEXT,
            relationship TEXT
        )
    ''')
    
    c.execute('''
        CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            person_id TEXT NOT NULL,
            is_user BOOLEAN NOT NULL,
            text TEXT NOT NULL,
            audio_url TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(person_id) REFERENCES people(id) ON DELETE CASCADE
        )
    ''')
    
    # Handle schema migration for existing databases
    for col, typedef in [
        ("photo_url",    "TEXT"),
        ("nickname",     "TEXT"),
        ("relationship", "TEXT"),
    ]:
        try:
            c.execute(f"ALTER TABLE people ADD COLUMN {col} {typedef}")
        except sqlite3.OperationalError:
            pass  # Column already exists
        
    conn.commit()
    conn.close()

# --- People Methods ---

def create_person(
    name: str,
    photo_url: Optional[str] = None,
    nickname: Optional[str] = None,
    relationship: Optional[str] = None,
) -> str:
    """Create a new person and return their ID."""
    person_id = str(uuid.uuid4())
    memory_collection = f"memories_{person_id}"
    
    conn = get_connection()
    c = conn.cursor()
    c.execute(
        "INSERT INTO people (id, name, memory_collection_name, photo_url, nickname, relationship) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (person_id, name, memory_collection, photo_url, nickname, relationship)
    )
    conn.commit()
    conn.close()
    return person_id

def get_person(person_id: str) -> Optional[Dict]:
    conn = get_connection()
    c = conn.cursor()
    c.execute("SELECT * FROM people WHERE id = ?", (person_id,))
    row = c.fetchone()
    conn.close()
    return dict(row) if row else None

def get_all_people() -> List[Dict]:
    conn = get_connection()
    c = conn.cursor()
    c.execute("SELECT * FROM people ORDER BY created_at DESC")
    rows = c.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def update_person_memory_count(person_id: str, count: int):
    conn = get_connection()
    c = conn.cursor()
    c.execute("UPDATE people SET memory_count = ? WHERE id = ?", (count, person_id))
    conn.commit()
    conn.close()

def update_person_voice_sample(person_id: str, voice_sample_path: str):
    conn = get_connection()
    c = conn.cursor()
    c.execute("UPDATE people SET voice_sample_path = ? WHERE id = ?", (voice_sample_path, person_id))
    conn.commit()
    conn.close()

def delete_person(person_id: str):
    conn = get_connection()
    # Enable foreign keys so CASCADE works
    conn.execute("PRAGMA foreign_keys = ON")
    c = conn.cursor()
    c.execute("DELETE FROM people WHERE id = ?", (person_id,))
    conn.commit()
    conn.close()

# --- Messages Methods ---

def add_message(person_id: str, is_user: bool, text: str, audio_url: Optional[str] = None) -> str:
    msg_id = str(uuid.uuid4())
    conn = get_connection()
    c = conn.cursor()
    c.execute(
        "INSERT INTO messages (id, person_id, is_user, text, audio_url) VALUES (?, ?, ?, ?, ?)",
        (msg_id, person_id, is_user, text, audio_url)
    )
    conn.commit()
    conn.close()
    return msg_id

def get_messages(person_id: str) -> List[Dict]:
    conn = get_connection()
    c = conn.cursor()
    c.execute("SELECT * FROM messages WHERE person_id = ? ORDER BY created_at ASC", (person_id,))
    rows = c.fetchall()
    conn.close()
    
    # Convert sqlite3.Row to dict and parse booleans
    msgs = []
    for row in rows:
        d = dict(row)
        d['is_user'] = bool(d['is_user'])
        msgs.append(d)
    return msgs

# Initialize the db tables on import
init_db()
