import random

import pytest

from app.engine import alphabeta, mcts, winning_move


def empty():
    return [[0] * 7 for _ in range(6)]


def place(board, cells, player):
    for row, col in cells:
        board[row][col] = player
    return board


@pytest.mark.parametrize(
    "cells",
    [
        [(5, 0), (5, 1), (5, 2), (5, 3)],  # horizontal
        [(5, 6), (4, 6), (3, 6), (2, 6)],  # vertical
        [(2, 0), (3, 1), (4, 2), (5, 3)],  # diagonal down-right
        [(5, 3), (4, 4), (3, 5), (2, 6)],  # diagonal up-right
    ],
)
@pytest.mark.parametrize("player", [1, 2])
def test_wins_detected_in_all_directions(cells, player):
    board = place(empty(), cells, player)
    assert winning_move(board, player)
    assert not winning_move(board, 3 - player)
    assert mcts.Board(board).check_win_from(*cells[-1])


def test_no_false_win_for_three():
    assert not winning_move(place(empty(), [(5, 0), (5, 1), (5, 2)], 1), 1)


# AI (2) has three stacked in column 6; human (1) has three on the bottom row.
WIN_BOARD = place(place(empty(), [(5, 6), (4, 6), (3, 6)], 2), [(5, 0), (5, 1), (5, 2), (4, 0)], 1)
# Human threatens column 3 to complete the bottom row; AI must block.
BLOCK_BOARD = place(place(empty(), [(5, 0), (5, 1), (5, 2)], 1), [(4, 0), (4, 1)], 2)


@pytest.mark.parametrize("depth", [1, 2, 4])
def test_alphabeta_takes_immediate_win(depth):
    assert alphabeta.best_move(WIN_BOARD, depth)[0] == (2, 6)


@pytest.mark.parametrize("depth", [2, 4])
def test_alphabeta_blocks_immediate_loss(depth):
    assert alphabeta.best_move(BLOCK_BOARD, depth)[0] == (5, 3)


@pytest.mark.parametrize("depth", [1, 2, 4, 6])
def test_alphabeta_empty_board_plays_centre(depth):
    move, nodes = alphabeta.best_move(empty(), depth)
    assert move == (5, 3)
    assert nodes > 1


def test_mcts_takes_immediate_win():
    random.seed(0)
    assert mcts.best_move(WIN_BOARD, 2000)[0] == (2, 6)


def test_mcts_blocks_immediate_loss():
    random.seed(0)
    assert mcts.best_move(BLOCK_BOARD, 2000)[0] == (5, 3)


def test_mcts_respects_budget():
    search = mcts.MCTS(mcts.Board(empty(), to_play=2))
    search.search(max_rollouts=50, time_limit=10)
    assert search.num_rollouts == 50
    assert search.node_count > 1
