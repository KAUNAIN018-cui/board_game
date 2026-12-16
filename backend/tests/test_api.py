import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def empty():
    return [[0] * 7 for _ in range(6)]


def test_health():
    assert client.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("algorithm", ["alphabeta", "mcts"])
@pytest.mark.parametrize("difficulty", ["easy", "medium", "hard"])
def test_move_happy_path(algorithm, difficulty):
    board = empty()
    board[5][3] = 1
    res = client.post("/api/move", json={"board": board, "algorithm": algorithm, "difficulty": difficulty})
    assert res.status_code == 200
    body = res.json()
    assert body["board"][body["row"]][body["column"]] == 2
    assert sum(map(sum, body["board"])) == 3
    assert body["winner"] == 0 and body["draw"] is False
    assert body["stats"]["algorithm"] == algorithm
    assert body["stats"]["nodes_evaluated"] > 0 and body["stats"]["time_ms"] >= 0


def test_move_reports_ai_win():
    board = empty()
    for r in (5, 4, 3):
        board[r][6] = 2
    for c in (0, 1, 2):
        board[5][c] = 1
    board[4][0] = 1
    body = client.post("/api/move", json={"board": board, "algorithm": "alphabeta", "difficulty": "easy"}).json()
    assert (body["row"], body["column"], body["winner"]) == (2, 6, 2)


def test_ai_may_move_first():
    res = client.post("/api/move", json={"board": empty(), "algorithm": "alphabeta", "difficulty": "easy"})
    assert res.status_code == 200


def bad(board=None, **overrides):
    body = {"board": empty() if board is None else board, "algorithm": "alphabeta", "difficulty": "easy"} | overrides
    return client.post("/api/move", json=body)


def with_cells(cells):
    board = empty()
    for (r, c), v in cells.items():
        board[r][c] = v
    return board


@pytest.mark.parametrize(
    "response",
    [
        lambda: bad(board=[[0] * 7 for _ in range(5)]),  # too few rows
        lambda: bad(board=[[0] * 6 for _ in range(6)]),  # too few columns
        lambda: bad(board=with_cells({(5, 0): 3})),  # bad value
        lambda: bad(board=with_cells({(5, 0): 2})),  # AI has more pieces than human
        lambda: bad(board=with_cells({(5, 0): 1, (5, 1): 1})),  # human two ahead
        lambda: bad(board=with_cells({(4, 0): 1})),  # floating piece
        lambda: bad(board=with_cells({(5, i): 1 for i in range(4)} | {(4, i): 2 for i in range(3)})),  # human won
        lambda: bad(board=[[1, 2, 1, 2, 1, 2, 1] for _ in range(6)]),  # full board / over
        lambda: bad(algorithm="minimax"),
        lambda: bad(difficulty="insane"),
        lambda: client.post("/api/move", json={"board": "nope"}),
    ],
)
def test_invalid_requests_return_422(response):
    assert response().status_code == 422
