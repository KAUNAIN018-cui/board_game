import type { Board } from './game'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '')

export type Algorithm = 'alphabeta' | 'mcts'
export type Difficulty = 'easy' | 'medium' | 'hard'

export interface MoveStats {
  algorithm: string
  nodes_evaluated: number
  time_ms: number
}

export interface MoveResponse {
  column: number
  row: number
  board: number[][]
  winner: 0 | 1 | 2
  draw: boolean
  stats: MoveStats
}

const TIMEOUT_MS = 90_000 // longer than a free-tier cold start (~30s) plus a hard search

/** Asks the backend for the AI's move. Throws an Error with a user-facing message; aborts rethrow as-is. */
export async function fetchMove(
  board: Board,
  algorithm: Algorithm,
  difficulty: Difficulty,
  signal: AbortSignal,
): Promise<MoveResponse> {
  let res: Response
  try {
    res = await fetch(`${API_URL}/api/move`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ board, algorithm, difficulty }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
    })
  } catch (e) {
    if (signal.aborted) throw e
    if (e instanceof DOMException && e.name === 'TimeoutError')
      throw new Error(`The AI server didn't answer within ${TIMEOUT_MS / 1000} seconds.`, { cause: e })
    throw new Error(`Can't reach the AI server at ${API_URL}.`, { cause: e })
  }
  if (!res.ok) {
    throw new Error(
      res.status === 422
        ? 'The server rejected the board as invalid (422).'
        : `The AI server returned an error (${res.status}).`,
    )
  }
  return res.json()
}

/** Fire-and-forget ping so a sleeping free-tier backend starts waking while the player makes a first move. */
export const wakeServer = () => fetch(`${API_URL}/api/health`).catch(() => {})
