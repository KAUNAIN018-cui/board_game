import os
import time
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .engine import AI, COLS, EMPTY, HUMAN, ROWS, alphabeta, is_full, mcts, winning_move

# Bounded so a request stays under ~2s on a small instance.
ALPHABETA_DEPTH = {"easy": 2, "medium": 4, "hard": 6}
MCTS_PLAYOUTS = {"easy": 300, "medium": 1500, "hard": 5000}
MCTS_TIME_LIMIT = 1.5

app = FastAPI(title="Connect 4 AI")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if o.strip()],
    allow_methods=["*"],
    allow_headers=["*"],
)


class MoveRequest(BaseModel):
    board: list[list[int]] = Field(min_length=ROWS, max_length=ROWS)
    algorithm: Literal["alphabeta", "mcts"]
    difficulty: Literal["easy", "medium", "hard"]


class Stats(BaseModel):
    algorithm: str
    nodes_evaluated: int
    time_ms: float


class MoveResponse(BaseModel):
    column: int
    row: int
    board: list[list[int]]
    winner: Literal[0, 1, 2]
    draw: bool
    stats: Stats


def board_error(board):
    """Why `board` is not a legal position with the AI to move, or None if it is."""
    if any(len(row) != COLS for row in board):
        return f"board must be {ROWS}x{COLS}"
    if any(cell not in (EMPTY, HUMAN, AI) for row in board for cell in row):
        return "cells must be 0, 1 or 2"
    for row in range(ROWS - 1):
        for col in range(COLS):
            if board[row][col] != EMPTY and board[row + 1][col] == EMPTY:
                return "pieces cannot float above an empty cell"
    humans = sum(row.count(HUMAN) for row in board)
    ais = sum(row.count(AI) for row in board)
    if humans - ais not in (0, 1):
        return "impossible piece counts for the AI to move"
    if winning_move(board, HUMAN) or winning_move(board, AI) or is_full(board):
        return "game is already over"
    return None


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.post("/api/move", response_model=MoveResponse)
def move(req: MoveRequest):
    if error := board_error(req.board):
        raise HTTPException(status_code=422, detail=error)

    start = time.perf_counter()
    if req.algorithm == "alphabeta":
        (row, column), nodes = alphabeta.best_move(req.board, ALPHABETA_DEPTH[req.difficulty])
    else:
        (row, column), nodes = mcts.best_move(req.board, MCTS_PLAYOUTS[req.difficulty], MCTS_TIME_LIMIT)
    elapsed_ms = (time.perf_counter() - start) * 1000

    board = [list(r) for r in req.board]
    board[row][column] = AI
    winner = AI if winning_move(board, AI) else 0
    return MoveResponse(
        column=column,
        row=row,
        board=board,
        winner=winner,
        draw=not winner and is_full(board),
        stats=Stats(algorithm=req.algorithm, nodes_evaluated=nodes, time_ms=round(elapsed_ms, 2)),
    )
