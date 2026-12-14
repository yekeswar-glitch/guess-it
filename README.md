A Word Guessing Game built with Flask, SQLite for local development, and PostgreSQL for hosted deployments.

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

## Free public deployment

The Render web service runs on its free tier, and player data is stored in a free PostgreSQL database. The free web service may sleep when idle, so the first visit after inactivity can take a little longer.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/yekeswar-glitch/guess-it)

1. Create a free PostgreSQL database with a provider such as [Neon](https://neon.tech/).
2. Copy its PostgreSQL connection URL. Use the pooled URL if the provider offers one.
3. In Render, choose **New → Blueprint**, connect this repository, and follow the prompts from `render.yaml`.
4. Paste the PostgreSQL URL when Render asks for `DATABASE_URL`, then deploy.

Render generates `SECRET_KEY` automatically. Do not commit database URLs or secret keys to the repository.

## Neon MCP

The workspace includes a VS Code MCP entry for Neon. Open the MCP server controls for **Neon**, start it, and complete the OAuth sign-in in your browser. Refresh the Copilot/agent session after authorization if the Neon tools do not appear. The server is configured not to return database secrets.
