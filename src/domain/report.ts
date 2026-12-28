import { Chess } from 'chess.js'
import { freeCaptures } from './drill'
import type { Grade } from './grade'

type Side = 'w' | 'b'
export type Kind = 'regalo' | 'mate' | 'gratis' | 'remate' | 'tactica'

export interface Game {
  id: string; white: string; black: string; side: Side; date: string; link?: string
  result: 'win' | 'loss' | 'draw'
  moves: string[]
  /** Segundos que quedaban tras cada jugada, si el PGN los trae. */
  clocks: number[]
}

export interface Mistake {
  /** Medias jugadas ya hechas antes del error. */
  ply: number
  fen: string; played: string; best: string; loss: number; kind: Kind; clock?: number
}

/** Una jugada de la partida con su símbolo. `best`: la del motor, si era otra. */
export interface Graded { san: string; grade: Grade; best?: string }

export interface Report {
  game: Omit<Game, 'moves' | 'clocks'>
  /** Evaluación tras cada media jugada, desde tu lado y limitada a ±10 peones. */
  evals: number[]
  mistakes: Mistake[]
  /** Falta en los informes guardados antes de que hubiera símbolos. */
  graded?: Graded[]
  /** Gambitos que tuviste a una jugada, y si los jugaste. */
  chances: { id: string; played: boolean }[]
}

const LIMIT = 1000
const MIN_LOSS = 200
const MIN_PLIES = 10

export const clamp = (cp: number) => Math.max(-LIMIT, Math.min(LIMIT, cp))

/** Nombre que más se repite; con empate no se puede saber quién eres. */
function guessUser(names: string[]): string | undefined {
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  const [first, second] = [...counts].sort((a, b) => b[1] - a[1])
  return first && first[1] !== second?.[1] ? first[0] : undefined
}

/** Lee un PGN con una o varias partidas. Omite variantes, partidas cortísimas y texto roto. */
export function parseGames(pgn: string, user = ''): { user?: string; games: Game[]; skipped: number } {
  const chunks = pgn.replace(/\r/g, '').split(/\n(?=\[Event )/).map((c) => c.trim()).filter(Boolean)
  let skipped = 0
  const parsed = chunks.flatMap((chunk) => {
    const game = new Chess()
    try {
      game.loadPgn(chunk)
    } catch {
      skipped++
      return []
    }
    const h = game.getHeaders()
    const variant = h.Variant && h.Variant !== 'Standard'
    if (variant || h.SetUp === '1' || game.history().length < MIN_PLIES) {
      skipped++
      return []
    }
    const clocks = [...chunk.matchAll(/\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g)].map((m) => +m[1] * 3600 + +m[2] * 60 + +m[3])
    return [{ h, moves: game.history(), clocks }]
  })

  const name = (user.trim() || guessUser(parsed.flatMap(({ h }) => [h.White, h.Black])))?.toLowerCase()
  if (!name) return { games: [], skipped }
  const games = parsed.flatMap(({ h, moves, clocks }): Game[] => {
    const side = h.White?.toLowerCase() === name ? 'w' : h.Black?.toLowerCase() === name ? 'b' : undefined
    if (!side) {
      skipped++
      return []
    }
    const won = h.Result === (side === 'w' ? '1-0' : '0-1')
    const link = [h.Link, h.Site].find((url) => /^https:\/\/(www\.)?(chess\.com|lichess\.org)\//.test(url ?? ''))
    return [{
      id: link ?? `${h.UTCDate ?? h.Date} ${h.UTCTime ?? ''} ${moves.join(' ')}`,
      white: h.White, black: h.Black, side, link,
      date: (h.UTCDate ?? h.Date ?? '').replaceAll('.', '-'),
      result: won ? 'win' : /^(1-0|0-1)$/.test(h.Result ?? '') ? 'loss' : 'draw',
      moves,
      // Si falta algún reloj no se puede saber a qué jugada corresponde cada uno.
      clocks: clocks.length === moves.length ? clocks : [],
    }]
  })
  return { user: name, games, skipped }
}

interface Move {
  fen: string; after: string
  /** Mejor jugada y puntuación antes de mover, desde tu lado. */
  best: string; before: number
  /** Mejor respuesta del rival y puntuación tras mover, desde el lado del rival. */
  reply: string; replyScore: number
}

/** Decide si una jugada es un error que merece entrenarse y de qué tipo. */
export function judgeMove({ fen, after, best, before, reply, replyScore }: Move): { loss: number; kind: Kind } | undefined {
  const mine = -replyScore
  const loss = clamp(before) - clamp(mine)
  // Con la partida decidida en un sentido u otro, el fallo no enseña nada.
  if (loss < MIN_LOSS || before < -500 || mine > 500) return
  if (replyScore >= 10000) return { loss, kind: 'mate' }
  if (before >= 10000) return { loss, kind: 'remate' }
  if (freeCaptures(after).includes(reply)) return { loss, kind: 'regalo' }
  return { loss, kind: freeCaptures(fen).includes(best) ? 'gratis' : 'tactica' }
}
