import { describe, expect, it } from 'vitest'
import { aiToMove, dropRow, emptyBoard, findWin, isFull, play, type Board, type Player } from './game'

/** Plays a sequence of [column, player] moves from an empty board. */
function build(moves: [number, Player][]): Board {
  let board = emptyBoard()
  for (const [col, p] of moves) {
    const next = play(board, col, p)
    if (!next) throw new Error(`illegal move ${col}`)
    board = next.board
  }
  return board
}

describe('dropRow / play', () => {
  it('lands on the bottom row of an empty column', () => {
    expect(dropRow(emptyBoard(), 3)).toBe(5)
  })

  it('stacks on top of existing pieces', () => {
    const board = build([[3, 1], [3, 2]])
    expect(dropRow(board, 3)).toBe(3)
    expect(board[5][3]).toBe(1)
    expect(board[4][3]).toBe(2)
  })

  it('rejects a full or out-of-range column', () => {
    const board = build(Array.from({ length: 6 }, (_, i): [number, Player] => [0, i % 2 ? 2 : 1]))
    expect(dropRow(board, 0)).toBe(-1)
    expect(play(board, 0, 1)).toBeNull()
    expect(play(board, 7, 1)).toBeNull()
    expect(play(board, -1, 1)).toBeNull()
  })

  it('does not mutate the input board', () => {
    const board = emptyBoard()
    play(board, 2, 1)
    expect(board).toEqual(emptyBoard())
  })
})

describe('findWin', () => {
  it('finds no winner on an empty board or with three in a row', () => {
    expect(findWin(emptyBoard())).toBeNull()
    expect(findWin(build([[0, 1], [1, 1], [2, 1]]))).toBeNull()
  })

  it('detects horizontal', () => {
    const win = findWin(build([[2, 1], [3, 1], [4, 1], [5, 1]]))
    expect(win?.player).toBe(1)
    expect(win?.cells).toEqual([[5, 2], [5, 3], [5, 4], [5, 5]])
  })

  it('detects vertical', () => {
    expect(findWin(build([[6, 2], [6, 2], [6, 2], [6, 2]]))?.player).toBe(2)
  })

  it('detects diagonal rising to the right', () => {
    // pieces at (5,0) (4,1) (3,2) (2,3)
    const board = build([
      [0, 1],
      [1, 2], [1, 1],
      [2, 2], [2, 2], [2, 1],
      [3, 2], [3, 2], [3, 2], [3, 1],
    ])
    expect(findWin(board)?.player).toBe(1)
  })

  it('detects diagonal rising to the left', () => {
    // pieces at (5,6) (4,5) (3,4) (2,3)
    const board = build([
      [6, 2],
      [5, 1], [5, 2],
      [4, 1], [4, 1], [4, 2],
      [3, 1], [3, 1], [3, 1], [3, 2],
    ])
    expect(findWin(board)?.player).toBe(2)
  })

  it('does not wrap around the board edge', () => {
    expect(findWin(build([[5, 1], [6, 1], [0, 1], [1, 1]]))).toBeNull()
  })
})

describe('draw', () => {
  it('a full board with no four in a row is a draw', () => {
    const a: Board[number] = [1, 2, 1, 2, 1, 2, 1]
    const b: Board[number] = [2, 1, 2, 1, 2, 1, 2]
    const board: Board = [a, a, b, b, a, a].map((row) => [...row])
    expect(isFull(board)).toBe(true)
    expect(findWin(board)).toBeNull()
  })

  it('a board with an empty top cell is not full', () => {
    expect(isFull(build([[0, 1]]))).toBe(false)
  })
})

describe('aiToMove', () => {
  it('human opens: AI moves after each human move', () => {
    expect(aiToMove(emptyBoard(), 'human')).toBe(false)
    expect(aiToMove(build([[3, 1]]), 'human')).toBe(true)
    expect(aiToMove(build([[3, 1], [3, 2]]), 'human')).toBe(false)
  })

  it('AI opens: AI moves on equal counts', () => {
    expect(aiToMove(emptyBoard(), 'ai')).toBe(true)
    expect(aiToMove(build([[3, 2]]), 'ai')).toBe(false)
    expect(aiToMove(build([[3, 2], [3, 1]]), 'ai')).toBe(true)
  })
})
