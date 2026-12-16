export const ROWS = 6
export const COLS = 7

export type Player = 1 | 2 // 1 = human, 2 = AI (matches the API)
export type Cell = 0 | Player
export type Board = Cell[][] // row 0 = top
export type First = 'human' | 'ai'

export const emptyBoard = (): Board =>
  Array.from({ length: ROWS }, () => Array<Cell>(COLS).fill(0))

/** Row a piece dropped in `col` lands on, or -1 if the column is full or doesn't exist. */
export function dropRow(board: Board, col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === 0) return r
  return -1
}

/** Returns a new board with the piece placed, or null if the move is illegal. */
export function play(board: Board, col: number, player: Player): { board: Board; row: number } | null {
  const row = dropRow(board, col)
  if (row < 0) return null
  const next = board.map((r) => [...r])
  next[row][col] = player
  return { board: next, row }
}

const DIRECTIONS = [
  [0, 1], // horizontal
  [1, 0], // vertical
  [1, 1], // diagonal ↘
  [1, -1], // diagonal ↙
]

export function findWin(board: Board): { player: Player; cells: [number, number][] } | null {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const player = board[r][c]
      if (!player) continue
      for (const [dr, dc] of DIRECTIONS) {
        const cells = [0, 1, 2, 3].map((i): [number, number] => [r + dr * i, c + dc * i])
        if (cells.every(([rr, cc]) => board[rr]?.[cc] === player)) return { player, cells }
      }
    }
  }
  return null
}

export const isFull = (board: Board) => board[0].every((cell) => cell !== 0)

/** Whose turn it is follows from the piece counts and who opened. */
export function aiToMove(board: Board, first: First): boolean {
  const cells = board.flat()
  const human = cells.filter((c) => c === 1).length
  const ai = cells.filter((c) => c === 2).length
  return first === 'ai' ? human === ai : human > ai
}
