import { buildFinder } from '../domain/finder'
import { gambitsIn } from '../domain/usage'
import { groups, mates, worthPlaying, type Side } from './repertoire'

let finder: ReturnType<typeof buildFinder> | undefined
const losing = new Set(groups.filter((g) => !worthPlaying(g)).map((g) => g.id))
const rank = new Map(groups.map((g, i) => [g.id, i]))
/** Más allá ya no empieza ningún gambito del repertorio. */
const MAX_PLIES = 30

/** El índice se construye en el primer uso. */
const findAll: ReturnType<typeof buildFinder> = (...args) => (finder ??= buildFinder(groups.filter((g) => g.gambit)))(...args)

/** Busca gambitos por posición, sin los que salen perdiendo. */
export const findGambits = (fen: string, side: Side) => findAll(fen, side, (id) => !losing.has(id))

/** Gambitos que ofreciste en una partida, incluidos los que salen perdiendo. */
export const gambitsPlayed = (moves: string[], side: Side) => gambitsIn(moves.slice(0, MAX_PLIES), side, findAll, (id) => rank.get(id)!)

let mateFinder: ReturnType<typeof buildFinder> | undefined
const slips = new Map(mates.map((m) => [m.name, m.slip]))
/** Mates que nacen de un gambito propio que sale perdiendo. */
const costly = new Set(mates.filter((m) => groups.some((g) => g.name === m.group && g.side === m.side && !worthPlaying(g))).map((m) => m.name))

/** Mates rápidos que aún pueden salir, el más cercano primero. `ready`: el rival ya ha fallado. */
export function findMates(fen: string, side: Side) {
  mateFinder ??= buildFinder(mates.map((m) => {
    const length = m.moves.split(' ').length
    return { id: m.name, side: m.side, lines: [{ name: m.name, moves: m.moves, book: length, offered: length }] }
  }))
  return mateFinder(fen, side).matches
    .map((m) => ({ ...m, ready: m.via.length > slips.get(m.id)! }))
    .filter((m) => m.remaining > 0 && (m.ready || !costly.has(m.id)))
    .sort((a, b) => a.remaining - b.remaining)
}
