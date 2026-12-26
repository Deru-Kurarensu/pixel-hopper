from app import app

client = app.test_client()


def test_pages():
    assert client.get("/").status_code == 200
    assert client.get("/healthz").json == {"status": "ok"}


def test_rejects_bad_scores():
    for body in (
        {"nickname": "<b>", "score": 10, "level": 1},
        {"nickname": "ok", "score": -1, "level": 1},
        {"nickname": "ok", "score": "10", "level": 1},
        {"nickname": "ok", "score": 10, "level": 4},
        {"nickname": "ok", "score": 10, "level": 3, "time_ms": 100},
        {"nickname": "ok", "score": 10, "level": 1, "time_ms": 40000},
    ):
        assert client.post("/api/scores", json=body).status_code == 400
    assert client.post("/api/scores", data="x").status_code == 400
