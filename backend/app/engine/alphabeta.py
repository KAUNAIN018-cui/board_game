"""Minimax with alpha-beta pruning, ported from the notebook. The AI (player 2) maximises."""

import math

from .board import AI, COLS, EMPTY, HUMAN, ROWS, game_over, get_possible_moves, winning_move

WIN_SCORE = 100_000_000_000_000


def evaluate_window(window, player):
    score = 0
    opp_piece = HUMAN if player == AI else AI

    if window.count(player) == 4:
        score += 100
    elif window.count(player) == 3 and window.count(EMPTY) == 1:
        score += 5
    elif window.count(player) == 2 and window.count(EMPTY) == 2:
        score += 2

    if window.count(opp_piece) == 3 and window.count(EMPTY) == 1:
        score -= 4

    return score


def static_evaluation(board, player):
    """Centre-column bonus plus the score of every horizontal, vertical and diagonal window of four."""
    score = [board[row][3] for row in range(ROWS)].count(player) * 3

    for row in range(ROWS):
        for col in range(COLS - 3):
            score += evaluate_window(board[row][col : col + 4], player)
    for col in range(COLS):
        column = [board[row][col] for row in range(ROWS)]
        for row in range(ROWS - 3):
            score += evaluate_window(column[row : row + 4], player)
    for row in range(ROWS - 3):
        for col in range(COLS - 3):
            score += evaluate_window([board[row + i][col + i] for i in range(4)], player)
            score += evaluate_window([board[row + 3 - i][col + i] for i in range(4)], player)

    return score


def abpruning(board, depth, alpha, beta, maximizing, counter):
    """Returns ((row, column) | None, eval). `counter` is a one-item list incremented per node visited."""
    counter[0] += 1
    if game_over(board):
        # Fix: the notebook scored every win the same, so the AI could postpone a win it already had.
        # Adding the remaining depth makes faster wins (and slower losses) score better.
        if winning_move(board, AI):
            return None, WIN_SCORE + depth
        if winning_move(board, HUMAN):
            return None, -WIN_SCORE - depth
        return None, 0
    if depth == 0:
        return None, static_evaluation(board, AI)

    piece = AI if maximizing else HUMAN
    best_move = None
    best_eval = -math.inf if maximizing else math.inf
    for row, col in get_possible_moves(board):
        board[row][col] = piece
        value = abpruning(board, depth - 1, alpha, beta, not maximizing, counter)[1]
        board[row][col] = EMPTY
        if (value > best_eval) if maximizing else (value < best_eval):
            best_eval, best_move = value, (row, col)
        if maximizing:
            alpha = max(alpha, best_eval)
        else:
            beta = min(beta, best_eval)
        if alpha >= beta:
            break
    return best_move, best_eval


def best_move(board, depth):
    """Pick the AI's move. Returns ((row, column), nodes_evaluated)."""
    grid = [list(r) for r in board]
    counter = [0]
    move, _ = abpruning(grid, depth, -math.inf, math.inf, True, counter)
    return move, counter[0]
