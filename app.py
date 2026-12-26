"""Pixel Hopper: Flask server for the game and its leaderboard."""
import os
import re

import requests
from dotenv import load_dotenv
from flask import Flask, jsonify, render_template, request

load_dotenv()

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2048

NICKNAME = re.compile(r"^[A-Za-z0-9 _-]{1,20}$")
MAX_SCORE = 100_000
LEVELS = 3
# A full run cannot be physically finished faster than about 28 seconds.
MIN_TIME_MS, MAX_TIME_MS = 27_000, 3_600_000


def supabase(method, **kwargs):
    """Call the scores table through Supabase's REST API."""
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_KEY", "")
    if not url or not key:
        raise RuntimeError("SUPABASE_URL and SUPABASE_KEY are not set")
    headers = {"apikey": key, **kwargs.pop("headers", {})}
    response = requests.request(
        method, f"{url}/rest/v1/scores", headers=headers, timeout=10, **kwargs
    )
    response.raise_for_status()
    return response


def is_int(value, low, high):
    return type(value) is int and low <= value <= high


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/healthz")
def healthz():
    return {"status": "ok"}


@app.get("/api/scores")
def get_scores():
    params = {
        "select": "nickname,score,level,time_ms",
        "order": "score.desc,created_at.asc",
        "limit": "10",
    }
    if request.args.get("board") == "fastest":
        params["time_ms"] = "not.is.null"
        params["order"] = "time_ms.asc,created_at.asc"
    try:
        return jsonify(supabase("GET", params=params).json())
    except (RuntimeError, requests.RequestException) as error:
        app.logger.warning("Could not load scores: %s", error)
        return {"error": "Leaderboard is offline"}, 503


@app.post("/api/scores")
def add_score():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return {"error": "Send JSON"}, 400
    nickname = str(data.get("nickname", "")).strip()
    score, level = data.get("score"), data.get("level")
    if not NICKNAME.match(nickname):
        return {"error": "Nickname: 1-20 letters, numbers, spaces, _ or -"}, 400
    if not is_int(score, 0, MAX_SCORE) or not is_int(level, 1, LEVELS):
        return {"error": "Invalid score or level"}, 400
    row = {"nickname": nickname, "score": score, "level": level}
    time_ms = data.get("time_ms")  # only sent when all levels are finished
    if time_ms is not None:
        if level != LEVELS or not is_int(time_ms, MIN_TIME_MS, MAX_TIME_MS):
            return {"error": "Invalid time"}, 400
        row["time_ms"] = time_ms
    try:
        supabase("POST", json=row, headers={"Prefer": "return=minimal"})
    except (RuntimeError, requests.RequestException) as error:
        app.logger.warning("Could not save score: %s", error)
        return {"error": "Leaderboard is offline"}, 503
    return {"saved": True}, 201


if __name__ == "__main__":
    app.run(debug=True, port=int(os.environ.get("PORT", 5000)))
