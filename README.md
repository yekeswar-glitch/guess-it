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

## Static GitHub Pages version

The static edition is configured to publish at [yekeswar-glitch.github.io/guess-it](https://yekeswar-glitch.github.io/guess-it/) once GitHub Pages is enabled for the repository. It works without a server; profiles and progress are stored only in the current browser and do not sync across devices. The Flask deployment below is still required for real accounts and shared database persistence.

## Free public deployment

The Render web service runs on its free tier, and player data is stored in a free PostgreSQL database. The free web service may sleep when idle, so the first visit after inactivity can take a little longer.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/yekeswar-glitch/guess-it)

1. Create a free PostgreSQL database with a provider such as [Neon](https://neon.tech/).
2. Copy its PostgreSQL connection URL. Use the pooled URL if the provider offers one.
3. In Render, choose **New → Blueprint**, connect this repository, and follow the prompts from `render.yaml`.
4. Paste the PostgreSQL URL when Render asks for `DATABASE_URL`, then deploy.

Render generates `SECRET_KEY` automatically. Do not commit database URLs or secret keys to the repository.

## Neon MCP

For GitHub Copilot cloud agent, add this read-only Neon MCP JSON in **Repository Settings → Copilot → MCP servers**:

```json
{
  "mcpServers": {
    "neon": {
      "type": "http",
      "url": "https://mcp.neon.tech/mcp?readonly=true",
      "headers": {
        "Authorization": "Bearer $COPILOT_MCP_NEON_API_KEY"
      },
      "tools": [
        "describe_project",
        "list_branches",
        "describe_branch",
        "get_database_tables",
        "describe_table_schema",
        "search_docs",
        "get_doc"
      ]
    }
  }
}
```

Add a Copilot agent secret named `COPILOT_MCP_NEON_API_KEY` containing a Neon API key, then save the MCP configuration. Never put the key itself in this repository. Refresh the Copilot agent session after saving so the Neon tools become available.
