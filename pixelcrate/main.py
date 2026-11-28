import os
import re
import secrets
import sqlite3
import random
from contextlib import contextmanager
from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from better_profanity import profanity

# Initialize profanity filter with custom tween/teen safety terms
profanity.load_censor_words()
CUSTOM_BLOCKLIST = [
    "doxx", "dox", "kys", "selfharm", "nsfw", "porn", "nude", "nudes",
    "onlyfans", "snapchat", "instagram", "tiktok", "discord", "whatsapp",
    "telegram", "kik", "omegle", "address", "zipcode", "postcode", "ssn"
]
profanity.add_censor_words(CUSTOM_BLOCKLIST)

app = FastAPI(title="PixelCrate Studio", docs_url=None, redoc_url=None)

DB_PATH = "pixelcrate.db"
os.makedirs("static", exist_ok=True)


@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                recovery_code TEXT NOT NULL,
                bio TEXT DEFAULT '',
                avatar_data TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS merch (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                canvas_json TEXT NOT NULL,
                png_data TEXT NOT NULL,
                is_flagged INTEGER DEFAULT 0,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            );
        """)


init_db()

# --- Privacy-First Middleware (Zero IP / Tracking) ---
@app.middleware("http")
async def privacy_and_security_headers(request: Request, call_next):
    response = await call_next(request)
    # Prevent third-party tracking, sniffing, and framing
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    return response


# --- Strict Safety & PII Validation ---
PII_PATTERNS = [
    r"@",  # No emails or @handles
    r"\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b",  # Phone numbers
    r"\b\d{5}(?:-\d{4})?\b",  # ZIP codes
    r"(?i)\b(my name is|i am called|call me|i live in|from|years old|yrs old|age\s*:?\s*\d+)\b",
    r"(?i)\b(snap|sc|ig|insta|discord|disc|tt|tiktok|wa|whatsapp|yt|youtube)\s*[:=-]\s*\w+",
    r"(?i)(https?://|www\.|\.com|\.net|\.org|\.io|\.gg)",  # No external links
]


def validate_safe_text(text: str, field_name: str, allow_empty: bool = False):
    cleaned = text.strip()
    if not cleaned and not allow_empty:
        raise HTTPException(status_code=400, detail=f"{field_name} cannot be empty.")

    if profanity.contains_profanity(cleaned):
        raise HTTPException(
            status_code=400,
            detail=f"{field_name} contains words not allowed in our community."
        )

    for pattern in PII_PATTERNS:
        if re.search(pattern, cleaned):
            raise HTTPException(
                status_code=400,
                detail=f"Safety Shield: Keep personal info, ages, locations, links, and social handles out of your {field_name}."
            )


def generate_recovery_code() -> str:
    adjectives = ["Pixel", "Neon", "Turbo", "Cosmic", "Cyber", "Glitch", "Retro", "Hyper"]
    nouns = ["Sprite", "Clicker", "Widget", "Shader", "Voxel", "Badge", "Avatar", "Sticker"]
    num = secrets.randbelow(9000) + 1000
    return f"{random.choice(adjectives)}-{random.choice(nouns)}-{num}"


# --- Pydantic Schemas ---
class SignupRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=20)
    bio: str = Field(default="", max_length=150)
    avatar_data: str = Field(..., min_length=20)  # Base64 PNG from safe avatar canvas


class LoginRequest(BaseModel):
    username: str
    recovery_code: str


class MerchSaveRequest(BaseModel):
    username: str
    recovery_code: str
    title: str = Field(..., min_length=2, max_length=40)
    category: str = Field(..., pattern="^(T-Shirt|Hoodie|Sticker Pack|PNGTuber Avatar|Desktop Clicker)$")
    canvas_json: str
    png_data: str


# --- API Endpoints ---
@app.get("/")
def serve_home():
    return FileResponse("static/index.html")


@app.post("/signup")
def signup(payload: SignupRequest):
    if not re.match(r"^[a-zA-Z0-9_]{3,20}$", payload.username):
        raise HTTPException(
            status_code=400,
            detail="Username must be 3-20 characters using only letters, numbers, or underscores."
        )

    validate_safe_text(payload.username, "Username")
    validate_safe_text(payload.bio, "Bio", allow_empty=True)

    # Ensure avatar is an image data URL generated by our canvas (blocks arbitrary files)
    if not payload.avatar_data.startswith("data:image/png;base64,"):
        raise HTTPException(status_code=400, detail="Invalid avatar format. Use the built-in Avatar Canvas.")

    recovery_code = generate_recovery_code()

    try:
        with get_db() as conn:
            conn.execute(
                "INSERT INTO users (username, recovery_code, bio, avatar_data) VALUES (?, ?, ?, ?)",
                (payload.username, recovery_code, payload.bio.strip(), payload.avatar_data)
            )
    except sqlite3.IntegrityError:
        raise HTTPException(status_code=409, detail="That username is already taken! Try another.")

    return {
        "message": "Creator account ready!",
        "username": payload.username,
        "recovery_code": recovery_code,
        "bio": payload.bio.strip(),
        "avatar_data": payload.avatar_data
    }


@app.post("/login")
def login(payload: LoginRequest):
    with get_db() as conn:
        user = conn.execute(
            "SELECT username, bio, avatar_data FROM users WHERE username = ? AND recovery_code = ?",
            (payload.username.strip(), payload.recovery_code.strip())
        ).fetchone()

    if not user:
        raise HTTPException(status_code=401, detail="Invalid username or secret recovery code.")

    return dict(user)


@app.post("/save-merch")
def save_merch(payload: MerchSaveRequest):
    validate_safe_text(payload.title, "Merch Title")

    if not payload.png_data.startswith("data:image/png;base64,"):
        raise HTTPException(status_code=400, detail="Invalid PNG export data.")

    with get_db() as conn:
        user = conn.execute(
            "SELECT id FROM users WHERE username = ? AND recovery_code = ?",
            (payload.username, payload.recovery_code)
        ).fetchone()

        if not user:
            raise HTTPException(status_code=401, detail="Please log in with your secret code to publish.")

        conn.execute(
            """INSERT INTO merch (username, title, category, canvas_json, png_data)
               VALUES (?, ?, ?, ?, ?)""",
            (payload.username, payload.title.strip(), payload.category, payload.canvas_json, payload.png_data)
        )

    return {"message": "Published to the Digital Merch Gallery!"}


@app.get("/gallery")
def get_gallery(category: str = "All"):
    with get_db() as conn:
        if category == "All":
            rows = conn.execute(
                """SELECT m.id, m.username, m.title, m.category, m.png_data, u.avatar_data
                   FROM merch m JOIN users u ON m.username = u.username
                   WHERE m.is_flagged = 0 ORDER BY m.id DESC LIMIT 50"""
            ).fetchall()
        else:
            rows = conn.execute(
                """SELECT m.id, m.username, m.title, m.category, m.png_data, u.avatar_data
                   FROM merch m JOIN users u ON m.username = u.username
                   WHERE m.is_flagged = 0 AND m.category = ? ORDER BY m.id DESC LIMIT 50""",
                (category,)
            ).fetchall()

    return {"items": [dict(r) for r in rows]}


@app.post("/report/{merch_id}")
def report_merch(merch_id: int):
    with get_db() as conn:
        conn.execute("UPDATE merch SET is_flagged = 1 WHERE id = ?", (merch_id,))
    return {"message": "Content hidden and queued for moderator review. Thanks for keeping the community safe!"}


app.mount("/static", StaticFiles(directory="static"), name="static")
