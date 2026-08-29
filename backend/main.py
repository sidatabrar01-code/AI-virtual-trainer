from pathlib import Path
from datetime import datetime, timedelta, timezone
import hashlib
import secrets
import sqlite3

import jwt
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field


# ============================================================
# PATHS
# ============================================================

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = BASE_DIR / "frontend"
DB_PATH = BASE_DIR / "virtual_trainer.db"

SECRET_KEY = "virtual-trainer-final-year-project-change-this-key"
ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 24


# ============================================================
# APP
# ============================================================

app = FastAPI(
    title="Virtual Trainer API",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer(auto_error=False)


# ============================================================
# DATABASE
# ============================================================

def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    try:
        yield connection
    finally:
        connection.close()


def init_db():
    connection = sqlite3.connect(DB_PATH)
    cursor = connection.cursor()

    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )

    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS workouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            exercise TEXT NOT NULL,
            reps INTEGER NOT NULL DEFAULT 0,
            sets INTEGER NOT NULL DEFAULT 1,
            duration INTEGER NOT NULL DEFAULT 0,
            form_score REAL NOT NULL DEFAULT 0,
            calories REAL NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )
        """
    )

    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS goals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            target_reps INTEGER NOT NULL DEFAULT 100,
            completed_reps INTEGER NOT NULL DEFAULT 0,
            target_sets INTEGER NOT NULL DEFAULT 3,
            FOREIGN KEY(user_id) REFERENCES users(id)
        )
        """
    )

    # Migrate databases created by earlier versions.
    columns = [row[1] for row in cursor.execute("PRAGMA table_info(goals)").fetchall()]
    if "target_sets" not in columns:
        cursor.execute(
            "ALTER TABLE goals ADD COLUMN target_sets INTEGER NOT NULL DEFAULT 3"
        )

    connection.commit()
    connection.close()


init_db()


# ============================================================
# PASSWORD HELPERS
# ============================================================

def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)

    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        120000,
    )

    return salt.hex() + ":" + digest.hex()


def verify_password(
    password: str,
    stored_hash: str,
) -> bool:

    try:
        salt_hex, digest_hex = stored_hash.split(":")

        salt = bytes.fromhex(salt_hex)

        calculated = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt,
            120000,
        )

        return secrets.compare_digest(
            calculated.hex(),
            digest_hex,
        )

    except Exception:
        return False


# ============================================================
# JWT
# ============================================================

def create_token(user_id: int, username: str) -> str:
    expiration = (
        datetime.now(timezone.utc)
        + timedelta(hours=TOKEN_EXPIRE_HOURS)
    )

    payload = {
        "sub": str(user_id),
        "username": username,
        "exp": expiration,
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
):
    if credentials is None:
        raise HTTPException(
            status_code=401,
            detail="Authentication required",
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM],
        )

        user_id = int(payload["sub"])
        username = payload["username"]

        return {
            "id": user_id,
            "username": username,
        }

    except Exception:
        raise HTTPException(
            status_code=401,
            detail="Invalid or expired token",
        )


# ============================================================
# MODELS
# ============================================================

class SignupRequest(BaseModel):
    username: str = Field(
        min_length=3,
        max_length=30,
    )

    password: str = Field(
        min_length=6,
        max_length=100,
    )


class LoginRequest(BaseModel):
    username: str
    password: str


class WorkoutRequest(BaseModel):
    exercise: str = "Biceps Curl"

    reps: int = Field(
        default=0,
        ge=0,
        le=10000,
    )

    sets: int = Field(
        default=1,
        ge=1,
        le=100,
    )

    duration: int = Field(
        default=0,
        ge=0,
        le=86400,
    )

    form_score: float = Field(
        default=0,
        ge=0,
        le=100,
    )

    calories: float = Field(
        default=0,
        ge=0,
        le=100000,
    )


class GoalRequest(BaseModel):
    target_reps: int = Field(
        default=100,
        ge=1,
        le=100000,
    )

    target_sets: int = Field(
        default=3,
        ge=1,
        le=100,
    )


# ============================================================
# BASIC ROUTES
# ============================================================

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "Virtual Trainer API",
    }


@app.get("/")
def home():
    return FileResponse(
        FRONTEND_DIR / "index.html"
    )


@app.get("/style.css")
def style():
    return FileResponse(
        FRONTEND_DIR / "style.css",
        media_type="text/css",
    )


@app.get("/app.js")
def javascript():
    return FileResponse(
        FRONTEND_DIR / "app.js",
        media_type="application/javascript",
    )


# ============================================================
# AUTH
# ============================================================

@app.post("/api/signup")
def signup(
    request: SignupRequest,
):
    username = request.username.strip()

    if not username:
        raise HTTPException(
            status_code=400,
            detail="Username is required",
        )

    connection = sqlite3.connect(DB_PATH)
    cursor = connection.cursor()

    cursor.execute(
        "SELECT id FROM users WHERE username = ?",
        (username,),
    )

    existing = cursor.fetchone()

    if existing:
        connection.close()

        raise HTTPException(
            status_code=409,
            detail="Username already exists",
        )

    password_hash = hash_password(request.password)

    created_at = datetime.now(
        timezone.utc
    ).isoformat()

    cursor.execute(
        """
        INSERT INTO users
        (username, password_hash, created_at)
        VALUES (?, ?, ?)
        """,
        (
            username,
            password_hash,
            created_at,
        ),
    )

    user_id = cursor.lastrowid

    cursor.execute(
        """
        INSERT INTO goals
        (user_id, target_reps, completed_reps, target_sets)
        VALUES (?, 100, 0, 3)
        """,
        (user_id,),
    )

    connection.commit()
    connection.close()

    token = create_token(
        user_id,
        username,
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user_id,
            "username": username,
        },
    }


@app.post("/api/login")
def login(
    request: LoginRequest,
):
    username = request.username.strip()

    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    cursor = connection.cursor()

    cursor.execute(
        """
        SELECT *
        FROM users
        WHERE username = ?
        """,
        (username,),
    )

    user = cursor.fetchone()

    connection.close()

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
        )

    if not verify_password(
        request.password,
        user["password_hash"],
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password",
        )

    token = create_token(
        user["id"],
        user["username"],
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user["id"],
            "username": user["username"],
        },
    }


@app.get("/api/me")
def me(
    user=Depends(get_current_user),
):
    return {
        "user": user,
    }


# ============================================================
# WORKOUTS
# ============================================================

@app.post("/api/workouts")
def save_workout(
    request: WorkoutRequest,
    user=Depends(get_current_user),
):
    created_at = datetime.now(
        timezone.utc
    ).isoformat()

    connection = sqlite3.connect(DB_PATH)
    cursor = connection.cursor()

    cursor.execute(
        """
        INSERT INTO workouts
        (
            user_id,
            exercise,
            reps,
            sets,
            duration,
            form_score,
            calories,
            created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            user["id"],
            request.exercise,
            request.reps,
            request.sets,
            request.duration,
            request.form_score,
            request.calories,
            created_at,
        ),
    )

    workout_id = cursor.lastrowid

    cursor.execute(
        """
        SELECT id, target_reps
        FROM goals
        WHERE user_id = ?
        """,
        (user["id"],),
    )

    goal = cursor.fetchone()

    if goal:
        cursor.execute(
            """
            UPDATE goals
            SET completed_reps = completed_reps + ?
            WHERE user_id = ?
            """,
            (
                request.reps,
                user["id"],
            ),
        )

    connection.commit()
    connection.close()

    return {
        "success": True,
        "workout_id": workout_id,
        "message": "Workout saved successfully",
    }


@app.get("/api/workouts")
def workouts(
    user=Depends(get_current_user),
):
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    cursor = connection.cursor()

    cursor.execute(
        """
        SELECT *
        FROM workouts
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 50
        """,
        (user["id"],),
    )

    rows = cursor.fetchall()

    connection.close()

    return {
        "workouts": [
            dict(row)
            for row in rows
        ]
    }


@app.get("/api/analytics")
def analytics(
    user=Depends(get_current_user),
):
    connection = sqlite3.connect(DB_PATH)
    cursor = connection.cursor()

    cursor.execute(
        """
        SELECT
            COUNT(*) AS sessions,
            COALESCE(SUM(reps), 0) AS total_reps,
            COALESCE(AVG(form_score), 0) AS avg_form,
            COALESCE(SUM(calories), 0) AS calories,
            COALESCE(SUM(duration), 0) AS duration
        FROM workouts
        WHERE user_id = ?
        """,
        (user["id"],),
    )

    row = cursor.fetchone()

    connection.close()

    return {
        "sessions": row[0],
        "total_reps": row[1],
        "avg_form": round(row[2], 1),
        "calories": round(row[3], 1),
        "duration": row[4],
    }


# ============================================================
# GOALS
# ============================================================

@app.get("/api/goals")
def get_goal(
    user=Depends(get_current_user),
):
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row

    cursor = connection.cursor()

    cursor.execute(
        """
        SELECT *
        FROM goals
        WHERE user_id = ?
        """,
        (user["id"],),
    )

    goal = cursor.fetchone()

    if goal is None:
        cursor.execute(
            """
            INSERT INTO goals
            (
                user_id,
                target_reps,
                completed_reps,
                target_sets
            )
            VALUES (?, 100, 0, 3)
            """,
            (user["id"],),
        )

        connection.commit()

        cursor.execute(
            """
            SELECT *
            FROM goals
            WHERE user_id = ?
            """,
            (user["id"],),
        )

        goal = cursor.fetchone()

    connection.close()

    return dict(goal)


@app.post("/api/goals")
def set_goal(
    request: GoalRequest,
    user=Depends(get_current_user),
):
    connection = sqlite3.connect(DB_PATH)
    cursor = connection.cursor()

    cursor.execute(
        """
        UPDATE goals
        SET target_reps = ?, target_sets = ?
        WHERE user_id = ?
        """,
        (
            request.target_reps,
            request.target_sets,
            user["id"],
        ),
    )

    connection.commit()
    connection.close()

    return {
        "success": True,
        "target_reps": request.target_reps,
        "target_sets": request.target_sets,
    }


# ============================================================
# STARTUP
# ============================================================

@app.on_event("startup")
def startup():
    init_db()

    print("========================================")
    print(" Virtual Trainer API")
    print(" Database:", DB_PATH)
    print(" Frontend:", FRONTEND_DIR)
    print("========================================")