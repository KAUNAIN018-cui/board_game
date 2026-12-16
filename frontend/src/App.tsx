import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { fetchMove, wakeServer, type Algorithm, type Difficulty, type MoveStats } from './api'
import { COLS, aiToMove, emptyBoard, findWin, isFull, play, type Board, type First, type Player } from './game'

interface Move {
  player: Player
  row: number
  col: number
  stats?: MoveStats
}

interface Game {
  board: Board
  first: First
  moves: Move[]
  /** Snapshot before each human move, for undo. */
  history: { board: Board; moves: number }[]
}

const newGameState = (first: First): Game => ({ board: emptyBoard(), first, moves: [], history: [] })

const ALGORITHM_NAMES: Record<string, string> = { alphabeta: 'Alpha-Beta', mcts: 'MCTS' }
const NAMES = { 1: 'you', 2: 'AI' } as const

export default function App() {
  const [algorithm, setAlgorithm] = useState<Algorithm>('alphabeta')
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [first, setFirst] = useState<First>('human')
  const [game, setGame] = useState<Game>(() => newGameState('human'))
  const [thinking, setThinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [focusCol, setFocusCol] = useState(3)
  const pending = useRef<AbortController | null>(null)
  const columns = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => {
    wakeServer()
  }, [])

  const win = findWin(game.board)
  const draw = !win && isFull(game.board)
  const over = Boolean(win) || draw
  const aiTurn = !over && aiToMove(game.board, game.first)
  const canPlay = !over && !aiTurn && !thinking
  const lastMove = game.moves.at(-1)
  const aiMoves = game.moves.map((m, i) => ({ ...m, n: i + 1 })).filter((m) => m.stats)

  function cancelPending() {
    pending.current?.abort()
    pending.current = null
    setThinking(false)
    setError(null)
  }

  async function askAI(g: Game) {
    const ctrl = new AbortController()
    pending.current = ctrl
    setThinking(true)
    setError(null)
    try {
      const res = await fetchMove(g.board, algorithm, difficulty, ctrl.signal)
      if (ctrl.signal.aborted) return
      // Apply the column locally rather than trusting the returned board, so client and server can't drift.
      const placed = play(g.board, res.column, 2)
      if (!placed) throw new Error(`The AI returned an illegal move (column ${res.column}).`)
      setGame({ ...g, board: placed.board, moves: [...g.moves, { player: 2, row: placed.row, col: res.column, stats: res.stats }] })
    } catch (e) {
      if (ctrl.signal.aborted) return
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      if (pending.current === ctrl) {
        pending.current = null
        setThinking(false)
      }
    }
  }

  function humanMove(col: number) {
    if (!canPlay) return
    const placed = play(game.board, col, 1)
    if (!placed) return
    const g: Game = {
      ...game,
      board: placed.board,
      moves: [...game.moves, { player: 1, row: placed.row, col }],
      history: [...game.history, { board: game.board, moves: game.moves.length }],
    }
    setGame(g)
    if (!findWin(g.board) && !isFull(g.board)) void askAI(g)
  }

  function newGame() {
    cancelPending()
    const g = newGameState(first)
    setGame(g)
    if (first === 'ai') void askAI(g)
  }

  function undo() {
    const last = game.history.at(-1)
    if (!last) return
    cancelPending()
    setGame({ ...game, board: last.board, moves: game.moves.slice(0, last.moves), history: game.history.slice(0, -1) })
  }

  function onBoardKey(e: KeyboardEvent) {
    const target = { ArrowLeft: focusCol - 1, ArrowRight: focusCol + 1, Home: 0, End: COLS - 1 }[e.key]
    if (target === undefined) return
    e.preventDefault()
    const col = Math.min(COLS - 1, Math.max(0, target))
    setFocusCol(col)
    columns.current[col]?.focus()
  }

  function columnLabel(col: number) {
    const pieces = game.board.map((row) => row[col]).filter(Boolean).reverse()
    const free = game.board.length - pieces.length
    const contents = pieces.length ? `bottom to top: ${pieces.map((p) => NAMES[p as Player]).join(', ')}` : 'empty'
    return `Column ${col + 1}, ${contents}. ${free ? `${free} spaces left` : 'Full'}.`
  }

  let status: string
  if (win) status = win.player === 1 ? 'You win!' : 'The AI wins.'
  else if (draw) status = 'Draw: the board is full.'
  else if (thinking) status = 'AI is thinking…'
  else if (error) status = 'The AI could not move.'
  else if (aiTurn) status = 'AI to move.'
  else status = lastMove ? `AI played column ${lastMove.col + 1}. Your turn.` : 'Your turn.'

  return (
    <>
      <header className="header">
        <h1>Connect 4 vs AI</h1>
        <p className="muted">Play against minimax with alpha-beta pruning or Monte Carlo Tree Search.</p>
      </header>

      <main className="layout">
        <section className="play" aria-label="Game">
          <div className="legend" aria-hidden="true">
            <span><i className="swatch p1" /> You</span>
            <span><i className="swatch p2" /> AI</span>
          </div>

          <div className="board" role="group" aria-label="Connect 4 board, 7 columns" onKeyDown={onBoardKey}>
            {Array.from({ length: COLS }, (_, c) => (
              <button
                key={c}
                ref={(el) => {
                  columns.current[c] = el
                }}
                type="button"
                className="col"
                tabIndex={c === focusCol ? 0 : -1}
                aria-disabled={!canPlay || game.board[0][c] !== 0}
                aria-label={columnLabel(c)}
                onFocus={() => setFocusCol(c)}
                onClick={() => humanMove(c)}
              >
                {game.board.map((row, r) => {
                  const cell = row[c]
                  const isLast = lastMove?.row === r && lastMove.col === c
                  const isWin = win?.cells.some(([wr, wc]) => wr === r && wc === c)
                  return (
                    <span key={r} className="cell">
                      {cell !== 0 && (
                        <span
                          className={`disc p${cell}${isLast ? ' drop' : ''}${isWin ? ' win' : ''}`}
                          style={isLast ? ({ '--rows': r + 1 } as CSSProperties) : undefined}
                        />
                      )}
                    </span>
                  )
                })}
              </button>
            ))}
          </div>

          <p className="hint muted">Click a column, or use ← → and Enter.</p>

          <div className={`status${over ? ' over' : ''}${error ? ' error' : ''}`} role="status">
            <p className="status-line">{status}</p>
            {thinking && (
              <p className="wake muted">Still waiting? The free-tier server sleeps when idle and can take about 30 seconds to wake up.</p>
            )}
            {error && (
              <p>
                {error} If it's hosted on a free tier it may be waking up, which takes about 30 seconds.{' '}
                <button type="button" className="btn" onClick={() => void askAI(game)}>
                  Retry
                </button>
              </p>
            )}
            {over && (
              <button type="button" className="btn primary" onClick={newGame}>
                Play again
              </button>
            )}
          </div>
        </section>

        <aside className="panel">
          <Choice
            legend="Opponent"
            name="algorithm"
            value={algorithm}
            onChange={setAlgorithm}
            options={[
              ['alphabeta', 'Alpha-Beta'],
              ['mcts', 'MCTS'],
            ]}
          />
          <Choice
            legend="Difficulty"
            name="difficulty"
            value={difficulty}
            onChange={setDifficulty}
            options={[
              ['easy', 'Easy'],
              ['medium', 'Medium'],
              ['hard', 'Hard'],
            ]}
          />
          <Choice
            legend="Who goes first"
            name="first"
            value={first}
            onChange={setFirst}
            options={[
              ['human', 'You'],
              ['ai', 'AI'],
            ]}
          />
          <p className="muted small">Opponent and difficulty apply from the AI's next move; who goes first applies to the next new game.</p>

          <div className="actions">
            <button type="button" className="btn primary" onClick={newGame}>
              New game
            </button>
            <button type="button" className="btn" onClick={undo} disabled={game.history.length === 0}>
              Undo
            </button>
          </div>

          <section aria-labelledby="stats-h">
            <h2 id="stats-h">AI search stats</h2>
            {aiMoves.length === 0 ? (
              <p className="muted small">No AI moves yet. Figures are reported by the server for each move.</p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Move</th>
                      <th scope="col">Algorithm</th>
                      <th scope="col">Nodes</th>
                      <th scope="col">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiMoves.toReversed().map((m) => (
                      <tr key={m.n}>
                        <td>
                          {m.n} <span className="muted">(col {m.col + 1})</span>
                        </td>
                        <td>{ALGORITHM_NAMES[m.stats!.algorithm] ?? m.stats!.algorithm}</td>
                        <td className="num">{m.stats!.nodes_evaluated.toLocaleString()}</td>
                        <td className="num">{m.stats!.time_ms.toLocaleString(undefined, { maximumFractionDigits: 1 })} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </aside>

        <section className="explain" aria-labelledby="how-h">
          <h2 id="how-h">How the AI works</h2>
          <div className="explain-grid">
            <div>
              <h3>Alpha-Beta (minimax)</h3>
              <p>
                Minimax looks a fixed number of moves ahead, assuming both players always pick their best reply, and
                scores the positions it reaches with a heuristic. Alpha-beta pruning skips branches that can't change
                the final choice, so it reaches the same depth while evaluating far fewer positions.
              </p>
            </div>
            <div>
              <h3>Monte Carlo Tree Search</h3>
              <p>
                MCTS doesn't need a scoring heuristic. It plays many quick random games from the current position and
                grows a search tree toward the moves that win most often, balancing trying new moves against
                revisiting promising ones.
              </p>
            </div>
          </div>
          <p className="muted small">
            Difficulty sets how much search each algorithm gets. Compare the nodes and time in the stats panel to see
            the trade-off.
          </p>
        </section>
      </main>
    </>
  )
}

function Choice<T extends string>(props: {
  legend: string
  name: string
  value: T
  options: [T, string][]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="choice">
      <legend>{props.legend}</legend>
      <div className="segments">
        {props.options.map(([v, label]) => (
          <label key={v}>
            <input type="radio" name={props.name} value={v} checked={props.value === v} onChange={() => props.onChange(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
