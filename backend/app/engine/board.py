"""Board helpers shared by both engines. Row 0 is the top row; 0 = empty, 1 = human, 2 = AI."""

ROWS, COLS = 6, 7
EMPTY, HUMAN, AI = 0, 1, 2
# Centre-first ordering: makes alpha-beta prune far more and breaks ties towards the centre.
COLUMN_ORDER = (3, 2, 4, 1, 5, 0, 6)


def drop_row(board, column):
    """Lowest empty row in `column`, or None if the column is full."""
    for row in range(ROWS - 1, -1, -1):
        if board[row][column] == EMPTY:
            return row
    return None


def get_possible_moves(board):
    """(row, column) for every playable column, centre first."""
    return [(row, col) for col in COLUMN_ORDER if (row := drop_row(board, col)) is not None]


def winning_move(board, player):
    """True if `player` has four in a row anywhere (horizontal, vertical or either diagonal)."""
    for row in range(ROWS):
        for col in range(COLS - 3):
            if all(board[row][col + i] == player for i in range(4)):
                return True
    for row in range(ROWS - 3):
        for col in range(COLS):
            if all(board[row + i][col] == player for i in range(4)):
                return True
    for row in range(ROWS - 3):
        for col in range(COLS - 3):
            if all(board[row + i][col + i] == player for i in range(4)):
                return True
    for row in range(3, ROWS):
        for col in range(COLS - 3):
            if all(board[row - i][col + i] == player for i in range(4)):
                return True
    return False


def is_full(board):
    return all(cell != EMPTY for cell in board[0])


def game_over(board):
    return winning_move(board, HUMAN) or winning_move(board, AI) or is_full(board)
