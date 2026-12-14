Just A Word Guessing Game built with Flask and SQLite.

## Features

- User registration and login
- Persistent high score, highest level, wins, and games played
- Per-user game progress saved between sessions
- Increasing word lengths as players advance

## Run locally

```bash
python -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py
```

Open `http://127.0.0.1:5000`.
