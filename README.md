# Pixel Hopper

A small side-scrolling platformer with a speedrun timer. Flask backend, Supabase leaderboard, hosted on Render.

## Run it in VS Code
1. Command Palette, `Git: Clone`, paste this repository's URL, open the folder.
2. In the terminal:
   - Windows (PowerShell): `python -m venv .venv` then `.venv\Scripts\Activate.ps1`
   - macOS/Linux: `python3 -m venv .venv` then `source .venv/bin/activate`
3. `pip install -r requirements.txt`
4. Copy `.env.example` to `.env` and fill in your Supabase URL and publishable key
   (Supabase dashboard, Project Settings, API Keys).
5. Select the `.venv` interpreter (`Python: Select Interpreter`), then press F5.
   Open http://localhost:5000

## Files
- `app.py`: web server and score API
- `static/engine.js`: physics, rules and level layouts
- `static/game.js`: drawing, controls, leaderboard
- `supabase/schema.sql`: database table and security rules

## Deploy
Render builds with `pip install -r requirements.txt` and starts with `gunicorn app:app`.
It needs the `SUPABASE_URL` and `SUPABASE_KEY` environment variables.

## Limit
Scores are calculated in the browser, so a determined player can fake one.
