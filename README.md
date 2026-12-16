# Connect 4 AI: Alpha-Beta Pruning vs Monte Carlo Tree Search

Play Connect 4 in the browser against one of two game-playing AIs written from scratch in Python. Each move shows how much search the AI really did.

**▶ Live demo: https://connect4-ai-one.vercel.app** · API: https://connect4-ai-api.vercel.app/docs

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

## Overview

This started as an AI lab project comparing two classic adversarial-search algorithms on Connect 4 ([original notebook](connect4_alphabeta_vs_mcts.ipynb)). It is now a full-stack app:

- **Backend:** a FastAPI service that runs the search engines and returns the AI's move along with real search statistics.
- **Frontend:** a React + TypeScript board you can play with the mouse or keyboard.

**Problem:** comparing algorithms inside a notebook is static. Playing against them shows how they trade move quality for speed: alpha-beta searches every move to a fixed depth, while MCTS samples random games within a playout budget.

## Features

- **Two AI opponents**
  - *Minimax with alpha-beta pruning:* windowed static evaluation, a centre-column bonus, centre-first move ordering, and a preference for the fastest win.
  - *Monte Carlo Tree Search:* UCT selection, expansion, random-playout simulation and backpropagation. A draw scores 0.5.
- **Three difficulty levels** that map to search depth and playout budgets (see below).
- **Live search stats:** nodes evaluated and time per move, measured by the backend.
- **Game controls:** choose who moves first, undo, new game. The winning four is highlighted.
- **Keyboard play** (← → Enter), ARIA labels on columns, and support for the `prefers-reduced-motion` setting.
- **Responsive** layout down to 360px wide.
- **Input validation:** the API rejects impossible boards with a 422 error (wrong shape, floating pieces, bad piece counts, game already over).
- **Cold-start handling:** the frontend wakes the backend when the page loads and shows a clear message if the server is asleep or unreachable.

| Difficulty | Alpha-beta depth | MCTS playouts |
|---|---|---|
| easy | 2 | 300 |
| medium | 4 | 1500 |
| hard | 6 | 5000 |

MCTS also stops after 1.5 s.

## Tech stack

| Layer | Tech |
|---|---|
| Backend | Python 3.12, FastAPI, Pydantic, Uvicorn |
| Frontend | React 19, TypeScript, Vite, plain CSS |
| Testing | pytest, Vitest |
| Linting | ruff, ESLint |
| Packaging | Docker (backend) |

## Architecture

```
Browser (React)                         FastAPI
┌───────────────────────┐  POST /api/move  ┌───────────────────────────┐
│ board state, rules,   │ ───────────────▶ │ validate board (Pydantic) │
│ win/draw checks,      │                  │ alphabeta.py | mcts.py    │
│ UI + animations       │ ◀─────────────── │ → column, stats           │
└───────────────────────┘  JSON            └───────────────────────────┘
```

The server is stateless: each request sends the full 6×7 board, and the server returns the AI's chosen column. The browser keeps the game state and places the AI's piece itself, so the client and server can't drift out of sync.

## Project structure

```
connect4-ai/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, request validation, CORS
│   │   └── engine/
│   │       ├── board.py       # shared board helpers
│   │       ├── alphabeta.py   # minimax + alpha-beta pruning
│   │       └── mcts.py        # Monte Carlo Tree Search
│   ├── tests/                 # engine + API tests (pytest)
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.tsx            # UI
│       ├── game.ts            # client-side rules
│       ├── game.test.ts       # Vitest
│       └── api.ts             # backend client
└── connect4_alphabeta_vs_mcts.ipynb   # original analysis
```

## Run locally

**Backend** (Python 3.12+):

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

**Frontend** (Node 20+), in a second terminal:

```bash
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

### Environment variables

| Variable | Where | Default | Purpose |
|---|---|---|---|
| `CORS_ORIGINS` | backend | `http://localhost:5173` | Comma-separated origins allowed to call the API |
| `VITE_API_URL` | frontend | `http://localhost:8000` | Backend base URL (no trailing slash) |

Each folder has a `.env.example` file you can copy.

## API

### `GET /api/health`

Returns `{"status": "ok"}`.

### `POST /api/move`

Request body:

```json
{
  "board": [[0,0,0,0,0,0,0], "... 6 rows of 7 ..."],
  "algorithm": "alphabeta",
  "difficulty": "medium"
}
```

On the board, row 0 is the top. Cell values: `0` empty, `1` human, `2` AI. The request means it is the AI's turn.

Response:

```json
{
  "column": 3,
  "row": 4,
  "board": [[...]],
  "winner": 0,
  "draw": false,
  "stats": { "algorithm": "alphabeta", "nodes_evaluated": 2686, "time_ms": 803.1 }
}
```

`winner` is `0` while no one has won yet. An invalid board returns `422`. Interactive docs are served at `/docs` when the backend is running.

## Testing

```bash
cd backend && pytest -q && ruff check .
cd frontend && npm test && npm run lint && npm run build
```

- **Backend (41 tests):** win detection in all four directions, taking an immediate win, blocking an immediate loss, the centre opening, and API happy paths plus 422 cases.
- **Frontend (14 tests):** where a piece lands, full and out-of-range columns, wins in all directions, no wrap-around at the board edge, draws, and turn order.

## Deployment

Both halves run on Vercel as two projects:

| Project | Root | Vercel setup | Environment |
|---|---|---|---|
| `connect4-ai-api` | `backend/` | FastAPI preset; entry file `app/main.py`; dependencies read from `pyproject.toml` | `CORS_ORIGINS=https://connect4-ai-one.vercel.app` |
| `connect4-ai` | `frontend/` | Vite preset; `npm run build`; output folder `dist` | `VITE_API_URL=https://connect4-ai-api.vercel.app` |

The backend also has a `Dockerfile` (it listens on `$PORT`), so it can run on Render, Railway or any other container host.

## Bugs fixed from the original notebook

- **Board orientation:** alpha-beta treated row 0 as the bottom and MCTS treated it as the top. Both now use row 0 as the top.
- **Delayed wins:** alpha-beta scored a win the same at any depth, so it could put off a win it already had. It now prefers the fastest win.
- **Draw scoring:** MCTS counted a draw as a win at one level and a loss at the next. A draw now scores 0.5 everywhere.
- **Starting position:** MCTS could only start from an empty board. It now loads any position and takes a playout budget plus a time cap.

## Future improvements

- An AI-vs-AI mode to measure win rates between the two algorithms.
- A transposition table and iterative deepening for alpha-beta.
- Component tests for the React UI.

## Credits

Built by Kaunain Hussain. The original lab project was done with Muhammad Abdullah (BS Artificial Intelligence, COMSATS Islamabad).

## License

[MIT](LICENSE)
