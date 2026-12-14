from __future__ import annotations

import json
import os
import sqlite3
from pathlib import Path

from faker import Faker
from flask import Flask, jsonify, request, send_file, session
from werkzeug.security import check_password_hash, generate_password_hash

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "development-only-change-this-secret")
faker = Faker()

MAX_TURNS = 6
DATABASE = Path(__file__).with_name("guess_it.db")


def get_db():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    with get_db() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT NOT NULL UNIQUE COLLATE NOCASE,
                password_hash TEXT NOT NULL,
                high_score INTEGER NOT NULL DEFAULT 0,
                highest_level INTEGER NOT NULL DEFAULT 1,
                current_level INTEGER NOT NULL DEFAULT 1,
                current_score INTEGER NOT NULL DEFAULT 0,
                total_wins INTEGER NOT NULL DEFAULT 0,
                games_played INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS game_sessions (
                user_id INTEGER PRIMARY KEY,
                word_length INTEGER NOT NULL,
                current_word TEXT NOT NULL,
                turns_used INTEGER NOT NULL DEFAULT 0,
                guesses TEXT NOT NULL DEFAULT '[]',
                incorrect TEXT NOT NULL DEFAULT '[]',
                misplaced TEXT NOT NULL DEFAULT '[]',
                is_game_over INTEGER NOT NULL DEFAULT 0,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );
            """
        )


def current_user():
    user_id = session.get("user_id")
    if not user_id:
        return None
    with get_db() as connection:
        return connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()


def generate_word(length):
    for _ in range(100):
        word = faker.word().lower()
        if word.isalpha() and len(word) == length:
            return word
    letters = "abcdefghijklmnopqrstuvwxyz"
    return "".join(letters[(length * index + 7) % 26] for index in range(length))


def evaluate_guess(current_word, guess):
    result = ["wrong"] * len(guess)
    remaining = {}

    for index, letter in enumerate(guess):
        if letter == current_word[index]:
            result[index] = "correct"
        else:
            remaining[current_word[index]] = remaining.get(current_word[index], 0) + 1

    for index, letter in enumerate(guess):
        if result[index] == "correct":
            continue
        if letter in current_word and remaining.get(letter, 0) > 0:
            result[index] = "misplaced"
            remaining[letter] -= 1

    wrong_letters = []
    misplaced_letters = []
    for letter, status in zip(guess, result):
        if status == "wrong" and letter not in wrong_letters:
            wrong_letters.append(letter)
        if status == "misplaced" and letter not in misplaced_letters:
            misplaced_letters.append(letter)

    return result, wrong_letters, misplaced_letters


def public_user(user):
    return {
        "id": user["id"],
        "username": user["username"],
        "high_score": user["high_score"],
        "highest_level": user["highest_level"],
        "current_level": user["current_level"],
        "current_score": user["current_score"],
        "total_wins": user["total_wins"],
        "games_played": user["games_played"],
    }


init_db()


@app.route("/")
def index():
    return send_file("index.html")


@app.route("/style.css")
def css():
    return send_file("style.css")


@app.route("/script.js")
def js():
    return send_file("script.js")


@app.route("/api/new-game", methods=["POST"])
def new_game():
    user = current_user()
    if not user:
        return jsonify({"ok": False, "message": "Please log in first."}), 401

    payload = request.get_json(silent=True) or {}
    reset = bool(payload.get("reset", False))

    with get_db() as connection:
        if reset:
            connection.execute(
                """
                UPDATE users
                SET current_level = 1, current_score = 0, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (user["id"],),
            )
            level = 1
        else:
            level = max(1, int(user["current_level"]))

        word_length = min(4 + level, 10)
        current_word = generate_word(word_length)
        connection.execute(
            """
            INSERT INTO game_sessions
                (user_id, word_length, current_word, turns_used, guesses, incorrect, misplaced, is_game_over, updated_at)
            VALUES (?, ?, ?, 0, '[]', '[]', '[]', 0, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                word_length = excluded.word_length,
                current_word = excluded.current_word,
                turns_used = 0,
                guesses = '[]',
                incorrect = '[]',
                misplaced = '[]',
                is_game_over = 0,
                updated_at = CURRENT_TIMESTAMP
            """,
            (user["id"], word_length, current_word),
        )
        saved_user = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()

    return jsonify({
        "ok": True,
        "word_length": word_length,
        "max_turns": MAX_TURNS,
        "turns_left": MAX_TURNS,
        "level": level,
        "player": public_user(saved_user),
    })


@app.route("/api/guess", methods=["POST"])
def guess():
    user = current_user()
    if not user:
        return jsonify({"ok": False, "message": "Please log in first."}), 401

    payload = request.get_json(silent=True) or {}
    guess_text = (payload.get("guess") or "").strip().lower()

    if not guess_text:
        return jsonify({"ok": False, "message": "Please enter a word."}), 400

    with get_db() as connection:
        game = connection.execute(
            "SELECT * FROM game_sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()

    if not game:
        return jsonify({"ok": False, "message": "Start a new game first."}), 400
    if game["is_game_over"]:
        return jsonify({"ok": False, "message": "This round is over. Start a new game."}), 400

    word_length = game["word_length"]
    if len(guess_text) != word_length or not guess_text.isalpha():
        return jsonify({
            "ok": False,
            "message": f"Please enter a {word_length}-letter word using only letters.",
        }), 400

    guesses = json.loads(game["guesses"])
    incorrect = json.loads(game["incorrect"])
    misplaced = json.loads(game["misplaced"])
    result, guess_incorrect, guess_misplaced = evaluate_guess(game["current_word"], guess_text)
    guesses.append({"value": guess_text, "result": result})
    turns_used = game["turns_used"] + 1

    for letter in guess_incorrect:
        if letter not in incorrect:
            incorrect.append(letter)
    for letter in guess_misplaced:
        if letter not in misplaced:
            misplaced.append(letter)

    won = guess_text == game["current_word"]
    game_over = won or turns_used >= MAX_TURNS
    saved_user = user

    with get_db() as connection:
        if won:
            round_score = word_length * 100 + (MAX_TURNS - turns_used) * 25
            current_score = user["current_score"] + round_score
            next_level = min(user["current_level"] + 1, 7)
            highest_level = max(user["highest_level"], next_level)
            current_level = next_level
            total_wins = user["total_wins"] + 1
            high_score = max(user["high_score"], current_score)
            connection.execute(
                """
                UPDATE users SET
                    high_score = ?,
                    highest_level = ?,
                    current_level = ?,
                    current_score = ?,
                    total_wins = ?,
                    games_played = games_played + 1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (high_score, highest_level, current_level, current_score, total_wins, user["id"]),
            )
        elif game_over:
            next_level = user["current_level"]
            current_score = user["current_score"]
            connection.execute(
                """
                UPDATE users SET
                    games_played = games_played + 1,
                    current_score = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
                """,
                (current_score, user["id"]),
            )
        else:
            next_level = user["current_level"]

        connection.execute(
            """
            UPDATE game_sessions SET
                turns_used = ?,
                guesses = ?,
                incorrect = ?,
                misplaced = ?,
                is_game_over = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
            """,
            (
                turns_used,
                json.dumps(guesses),
                json.dumps(incorrect),
                json.dumps(misplaced),
                1 if game_over else 0,
                user["id"],
            ),
        )
        saved_user = connection.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()

    return jsonify({
        "ok": True,
        "won": won,
        "game_over": game_over,
        "turns_used": turns_used,
        "turns_left": max(0, MAX_TURNS - turns_used),
        "guesses": guesses,
        "incorrect": incorrect,
        "misplaced": misplaced,
        "answer": game["current_word"].upper() if won or game_over else None,
        "level": next_level,
        "round_score": round_score if won else 0,
        "player": public_user(saved_user),
    })


@app.route("/api/register", methods=["POST"])
def register():
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()
    password = payload.get("password") or ""

    if len(username) < 3 or len(username) > 20 or not username.replace("_", "").isalnum():
        return jsonify({"ok": False, "message": "Username must be 3-20 letters or numbers (underscore allowed)."}), 400
    if len(password) < 6:
        return jsonify({"ok": False, "message": "Password must be at least 6 characters."}), 400

    with get_db() as connection:
        existing = connection.execute(
            "SELECT id FROM users WHERE username = ? COLLATE NOCASE", (username,)
        ).fetchone()
        if existing:
            return jsonify({"ok": False, "message": "That username is already taken."}), 409
        cursor = connection.execute(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            (username, generate_password_hash(password)),
        )
        user_id = cursor.lastrowid

    session.clear()
    session["user_id"] = user_id
    user = current_user()
    return jsonify({"ok": True, "player": public_user(user)})


@app.route("/api/login", methods=["POST"])
def login():
    payload = request.get_json(silent=True) or {}
    username = (payload.get("username") or "").strip()
    password = payload.get("password") or ""

    with get_db() as connection:
        user = connection.execute(
            "SELECT * FROM users WHERE username = ? COLLATE NOCASE", (username,)
        ).fetchone()

    if not user or not check_password_hash(user["password_hash"], password):
        return jsonify({"ok": False, "message": "Invalid username or password."}), 401

    session.clear()
    session["user_id"] = user["id"]
    return jsonify({"ok": True, "player": public_user(user)})


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return jsonify({"ok": True})


@app.route("/api/me")
def me():
    user = current_user()
    if not user:
        return jsonify({"ok": True, "authenticated": False})
    with get_db() as connection:
        game = connection.execute(
            "SELECT * FROM game_sessions WHERE user_id = ?", (user["id"],)
        ).fetchone()
    game_data = None
    if game:
        game_data = {
            "word_length": game["word_length"],
            "turns_used": game["turns_used"],
            "turns_left": max(0, MAX_TURNS - game["turns_used"]),
            "guesses": json.loads(game["guesses"]),
            "incorrect": json.loads(game["incorrect"]),
            "misplaced": json.loads(game["misplaced"]),
            "is_game_over": bool(game["is_game_over"]),
        }
    return jsonify({
        "ok": True,
        "authenticated": True,
        "player": public_user(user),
        "game": game_data,
    })


if __name__ == "__main__":
    app.run(debug=True)
