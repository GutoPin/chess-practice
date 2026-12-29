import { buildFinder, type Match } from '../domain/finder'
import { gambitsIn } from '../domain/usage'
import { coreOf, entryPly, findGroup, groups, mainLines, mates, titleOf, worthPlaying, type Side } from './repertoire'

let finder: ReturnType<typeof buildFinder> | undefined
const losing = new Set(groups.filter((g) => !worthPlaying(g)).map((g) => g.id))
const rank = new Map(groups.map((g, i) => [g.id, i]))
/** Más allá ya no empieza ningún gambito del repertorio. */
const MAX_PLIES = 30

/** El índice se construye en el primer uso. */
const findAll: ReturnType<typeof buildFinder> = (...args) => (finder ??= buildFinder(groups.filter((g) => g.gambit).map((g) => ({ ...g, lines: mainLines(g) }))))(...args)

/** Busca gambitos por posición, sin los que salen perdiendo. */
export const findGambits = (fen: string, side: Side) => findAll(fen, side, (id) => !losing.has(id))

/** Gambitos que ofreciste en una partida, incluidos los que salen perdiendo. */
export const gambitsPlayed = (moves: string[], side: Side) => gambitsIn(moves.slice(0, MAX_PLIES), side, findAll, (id) => rank.get(id)!)

let openingFinder: ReturnType<typeof buildFinder> | undefined
/** Aperturas del grupo principal que no son gambitos: solo salen si las tienes elegidas. */
function findOpenings(fen: string, side: Side, mine: string[]) {
  openingFinder ??= buildFinder(groups.filter((g) => !g.gambit && coreOf(g.id)).map((g) => ({
    ...g, lines: g.lines.map((l) => ({ ...l, offered: entryPly(l.moves, coreOf(g.id)!.root!) })),
  })))
  return openingFinder(fen, side, (id) => mine.includes(id)).matches
}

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

export interface Chance {
  id: string; title: string
  /** Tu siguiente jugada para ir a por ello. */
  san: string
  /** `mate`: el rival ya falló. `dentro`: gambito en el tablero. `ahora`: esta jugada lo ofrece. `trampa`: mate que pide un fallo. `luego`: gambito que aún tarda. */
  kind: 'mate' | 'dentro' | 'ahora' | 'trampa' | 'luego'
  /** Jugadas tuyas que faltan, contando esta. */
  steps: number
}
const ROOM = 4

/** Lo que te puede salir cuando te toca mover, con lo urgente primero y tus jugadas (`mine`) por delante de las demás. */
export function chancesAt(fen: string, side: Side, mine: string[] = []): Chance[] {
  const own = (m: { id: string }) => (mine.includes(m.id) ? 0 : 1)
  const make = (kind: Chance['kind'], list: Match[], title: (id: string) => string, max: number) =>
    list.slice(0, max).map((m): Chance => ({ id: m.id, title: title(m.id), san: m.next[0], kind, steps: Math.ceil(m.remaining / 2) }))
  const gambit = (id: string) => titleOf(findGroup(id)!)
  const score = (m: Match) => findGroup(m.id)!.score ?? 0
  const found = [...findGambits(fen, side).matches, ...findOpenings(fen, side, mine)].filter((m) => m.next.length)
  const best = (list: Match[]) => list.sort((a, b) => own(a) - own(b) || score(b) - score(a))
  const known = (list: Match[]) => list.sort((a, b) => own(a) - own(b) || rank.get(a.id)! - rank.get(b.id)!)
  const threats = findMates(fen, side)
  return [
    ...make('mate', threats.filter((m) => m.ready), (id) => id, 2),
    ...make('dentro', best(found.filter((m) => m.remaining <= 0)), gambit, 1),
    ...make('ahora', best(found.filter((m) => m.remaining === 1)), gambit, 3),
    ...[
      ...make('trampa', threats.filter((m) => !m.ready).sort((a, b) => own(a) - own(b)), (id) => id, 2),
      ...make('luego', known(found.filter((m) => m.remaining > 1)), gambit, ROOM),
    ].sort((a, b) => own(a) - own(b)),
  ].slice(0, ROOM)
}

/** Sin teoría de gambitos por medio, cuántas veces cae en un mate un rival flojo. */
const FALL = 0.5

/** Cómo abre el rival para que te salgan gambitos: teoría, más lo que más se juega. `weak`: también cae en mates. Nada si aquí ya no hay ninguno. */
export function openingReply(fen: string, side: Side, weak: boolean, random = Math.random): string | undefined {
  const theory = findGambits(fen, side).moves.flatMap((m) => Array<string>(m.count).fill(m.san))
  if (!theory.length && random() >= FALL) return
  const pool = weak ? [...theory, ...findMates(fen, side).map((m) => m.next[0])] : theory
  return pool[Math.floor(random() * pool.length)]
}
