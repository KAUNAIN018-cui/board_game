"""Monte Carlo Tree Search (UCT), ported from the notebook."""

import math
import random
import time
from copy import deepcopy

from .board import AI, COLS, EMPTY, HUMAN, ROWS, drop_row

EXPLORATION = math.sqrt(2)
DRAW = 3


class Board:
    def __init__(self, grid=None, to_play=HUMAN):
        self.board = [list(r) for r in grid] if grid else [[EMPTY] * COLS for _ in range(ROWS)]
        self.to_play = to_play
        # Fix: the notebook always started from an empty board; derive column heights from the grid.
        self.height = [-1 if (r := drop_row(self.board, c)) is None else r for c in range(COLS)]
        self.last_played = []

    def move(self, col):
        self.board[self.height[col]][col] = self.to_play
        self.last_played = [self.height[col], col]
        self.height[col] -= 1
        self.to_play = AI if self.to_play == HUMAN else HUMAN

    def get_legal_moves(self):
        return [col for col in range(COLS) if self.board[0][col] == EMPTY]

    def check_win(self):
        if self.last_played and self.check_win_from(*self.last_played):
            return self.board[self.last_played[0]][self.last_played[1]]
        return 0

    def check_win_from(self, row, col):
        """Count matching pieces both ways along each of the 4 lines through the last move."""
        player = self.board[row][col]
        for d_row, d_col in ((1, 0), (0, 1), (1, 1), (1, -1)):
            consecutive = 1
            for sign in (1, -1):
                r, c = row + sign * d_row, col + sign * d_col
                while 0 <= r < ROWS and 0 <= c < COLS and self.board[r][c] == player:
                    consecutive += 1
                    r, c = r + sign * d_row, c + sign * d_col
            if consecutive >= 4:
                return True
        return False

    def game_over(self):
        return bool(self.check_win()) or not self.get_legal_moves()

    def get_outcome(self):
        return self.check_win() or DRAW


class Node:
    def __init__(self, move, parent):
        self.move = move
        self.parent = parent
        self.N = 0
        self.Q = 0.0
        self.children = {}

    def add_children(self, children):
        for child in children:
            self.children[child.move] = child

    def value(self, explore=EXPLORATION):
        if self.N == 0:
            return 0 if explore == 0 else math.inf
        return self.Q / self.N + explore * math.sqrt(math.log(self.parent.N) / self.N)


class MCTS:
    def __init__(self, state):
        self.root_state = deepcopy(state)
        self.root = Node(None, None)
        self.node_count = 1
        self.num_rollouts = 0
        self.run_time = 0.0

    def select_node(self):
        node = self.root
        state = deepcopy(self.root_state)

        while node.children:
            children = node.children.values()
            max_value = max(n.value() for n in children)
            node = random.choice([n for n in children if n.value() == max_value])
            state.move(node.move)
            if node.N == 0:
                return node, state

        if self.expand(node, state):
            node = random.choice(list(node.children.values()))
            state.move(node.move)

        return node, state

    def expand(self, parent, state):
        if state.game_over():
            return False
        children = [Node(move, parent) for move in state.get_legal_moves()]
        parent.add_children(children)
        self.node_count += len(children)
        return True

    def roll_out(self, state):
        while not state.game_over():
            state.move(random.choice(state.get_legal_moves()))
        return state.get_outcome()

    def back_propagate(self, node, turn, outcome):
        # Q is from the view of the player who moved into the node, i.e. not `turn`.
        # Fix: the notebook scored a draw as a win at the leaf but a loss everywhere above; use 0.5 throughout.
        reward = 0.5 if outcome == DRAW else (0 if outcome == turn else 1)
        while node is not None:
            node.N += 1
            node.Q += reward
            node = node.parent
            if outcome != DRAW:
                reward = 1 - reward

    def search(self, max_rollouts, time_limit):
        """Run until `max_rollouts` playouts or `time_limit` seconds, whichever comes first (at least one)."""
        start = time.perf_counter()
        while self.num_rollouts < max_rollouts and (self.num_rollouts == 0 or time.perf_counter() - start < time_limit):
            node, state = self.select_node()
            outcome = self.roll_out(state)
            self.back_propagate(node, state.to_play, outcome)
            self.num_rollouts += 1
        self.run_time = time.perf_counter() - start

    def best_move(self):
        max_n = max(n.N for n in self.root.children.values())
        return random.choice([n for n in self.root.children.values() if n.N == max_n]).move


def best_move(board, max_rollouts, time_limit=1.5):
    """Pick the AI's move. Returns ((row, column), nodes_evaluated = tree nodes created)."""
    state = Board(board, to_play=AI)
    search = MCTS(state)
    search.search(max_rollouts, time_limit)
    col = search.best_move()
    return (state.height[col], col), search.node_count
