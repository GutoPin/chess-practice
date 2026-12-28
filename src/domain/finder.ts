import { Chess } from 'chess.js'
import type { Line } from './tree'

type Side = 'w' | 'b'
/** `offered`: medias jugadas hasta que el gambito queda ofrecido. */
export interface GambitLine extends Line { offered: number }
interface Gambit { id: string; side: Side; lines: GambitLine[] }

export interface Match {
  id: string
  /** Medias jugadas que faltan para ofrecerlo; 0 o menos si ya está en el tablero. */
  remaining: number
  /** Jugadas siguientes conocidas, de más a menos frecuente. */
  next: string[]
  /** Camino más habitual hasta ofrecerlo. */
  path: string[]
  /** Orden de la teoría que llega a esta posición; puede no ser el de tu partida. */
  via: string[]
}
export interface Search { matches: Match[]; moves: { san: string; count: number }[] }

/** Posición sin contadores: iguala partidas que llegan por distinto orden. */
export const keyOf = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

/** Línea que pasa por una posición; `ply`: medias jugadas ya hechas. */
export interface Hit<T> { line: T; moves: string[]; ply: number }

/** Indexa líneas por posición: las encuentra aunque la partida llegue por otro orden. */
export function indexLines<T extends { moves: string }>(lines: T[]): (fen: string) => Hit<T>[] {
  const index = new Map<string, Hit<T>[]>()
  const fens = new Map<string, string>([['', new Chess().fen()]])
  for (const line of lines) {
    const moves = line.moves.split(' ')
    let path = ''
    for (let ply = 0; ply <= moves.length; ply++) {
      if (ply) {
        const before = fens.get(path)!
        path += ` ${moves[ply - 1]}`
        // Muchas líneas comparten inicio: cada prefijo se calcula una vez.
        if (!fens.has(path)) {
          const game = new Chess(before)
          game.move(moves[ply - 1])
          fens.set(path, game.fen())
        }
      }
      const key = keyOf(fens.get(path)!)
      const hits = index.get(key)
      if (hits) hits.push({ line, moves, ply })
      else index.set(key, [{ line, moves, ply }])
    }
  }
  return (fen) => index.get(keyOf(fen)) ?? []
}

interface Offer { gambit: Gambit; moves: string[]; ply: number; remaining: number }

const pathOf = (h: Offer) => h.moves.slice(h.ply, h.ply + Math.max(0, h.remaining))

/** Si se puede jugar ya, esa; si no, el camino que comparten más variantes, no el más corto. */
function pickHit(hits: Offer[]): Offer {
  const closest = hits.reduce((a, b) => (b.remaining < a.remaining ? b : a))
  if (closest.remaining <= 1) return closest
  const votes = new Map<string, number>()
  for (const h of hits) votes.set(pathOf(h).join(' '), (votes.get(pathOf(h).join(' ')) ?? 0) + 1)
  const score = (h: Offer) => votes.get(pathOf(h).join(' '))! - h.remaining / 1000
  return hits.reduce((a, b) => (score(b) > score(a) ? b : a))
}

/** Indexa los gambitos por posición y devuelve la función de búsqueda. */
export function buildFinder(gambits: Gambit[]) {
  const at = indexLines(gambits.flatMap((gambit) => gambit.lines.map(({ moves, offered }) => ({ gambit, moves, offered }))))

  return (fen: string, side: Side, accept: (id: string) => boolean = () => true): Search => {
    const byGambit = new Map<string, Offer[]>()
    for (const { line: { gambit, offered }, moves, ply } of at(fen)) {
      if (gambit.side !== side || !accept(gambit.id)) continue
      byGambit.set(gambit.id, [...(byGambit.get(gambit.id) ?? []), { gambit, moves, ply, remaining: offered - ply }])
    }

    const counts = new Map<string, Set<string>>()
    const matches = [...byGambit].map(([id, hits]): Match => {
      const best = pickHit(hits)
      const frequency = new Map<string, number>()
      for (const { moves, ply, remaining } of hits) {
        const san = moves[ply]
        if (!san) continue
        counts.set(san, (counts.get(san) ?? new Set()).add(id))
        // Solo cuentan las jugadas coherentes con el estado elegido.
        if (best.remaining <= 0 || (best.remaining === 1 ? remaining === 1 : san === best.moves[best.ply])) frequency.set(san, (frequency.get(san) ?? 0) + 1)
      }
      return {
        id, remaining: best.remaining,
        next: [...frequency].sort((a, b) => b[1] - a[1]).map(([san]) => san),
        path: pathOf(best),
        via: best.moves.slice(0, best.ply),
      }
    })
    const moves = [...counts].map(([san, ids]) => ({ san, count: ids.size })).sort((a, b) => b.count - a.count)
    return { matches, moves }
  }
}
