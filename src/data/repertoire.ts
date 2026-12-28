import { Chess } from 'chess.js'
import type { GambitLine } from '../domain/finder'
import { soundness } from '../domain/judge'
import type { Line } from '../domain/tree'
import bullet from './bullet.json'
import data from './openings.json'
import notes from './notes.json'
import traps from './traps.json'
import wins from './wins.json'

export type Side = 'w' | 'b'
export interface Group {
  id: string; name: string; gambit: boolean; side: Side; eco: string; root: string
  fen: string; last: string[]; score: number | null; lines: GambitLine[]
}
/** `slip`: índice de la jugada que pierde. `gain`: puntos de material con los que se acaba, mate o solo ventaja. */
export interface Trap { name: string; group: string; side: Side; moves: string; slip: number; gain?: number | 'mate' | 'ventaja' }
interface Win { slip: number; gain: number | 'mate'; moves: string }
export interface Note { es: string; idea?: string; plan?: string }
/** Apertura para jugar casi de memoria: un orden fijo, que es el de su primera línea, y cuándo salirse de él. */
export interface System extends Group { idea: string; plan: string; rules: { when: string; play: string; why: string }[] }

const NOTES: Record<string, Note> = notes
const NAMES: Record<string, string> = data.names
const rank = new Map(Object.keys(NOTES).map((name, i) => [name, i]))
const order = (g: Group) => rank.get(g.name) ?? 1000 - g.lines.length

/** Tablero al final de una línea. */
export function boardAfter(moves: string) {
  const game = new Chess()
  for (const san of moves.split(' ')) game.move(san)
  const last = game.history({ verbose: true }).at(-1)!
  return { fen: game.fen(), last: [last.from, last.to] }
}

export const systems = bullet.map((s): System => ({
  ...s, side: s.side as Side, gambit: false, eco: '', score: null, root: s.lines[0].moves, ...boardAfter(s.lines[0].moves),
  lines: s.lines.map((l) => ({ ...l, book: l.moves.split(' ').length, offered: 0 })),
}))
export const groups = [...systems, ...(data.groups as Group[]).toSorted((a, b) => order(a) - order(b))]
export const allTraps = traps as Trap[]
/** Trampas que acaban en mate, de la más corta a la más larga. */
export const mates = allTraps.filter((t) => t.moves.endsWith('#')).toSorted((a, b) => a.moves.split(' ').length - b.moves.split(' ').length)
export const mateUrl = (name: string) => `#/mates/${encodeURIComponent(name)}`

/** Falso si el motor ve perdido a quien juega el gambito. */
export const worthPlaying = (g: Group) => g.score === null || soundness(g.score) !== 'arriesgado'
export const findGroup = (id: string) => groups.find((g) => g.id === id)
export const noteOf = (g: Group): Note | undefined => NOTES[g.name]
export const titleOf = (g: Group) => noteOf(g)?.es ?? g.name
/** Trampas conocidas y errores del rival que castiga el motor; al final, las que van contra ti. */
export const trapsOf = (g: Group): Trap[] => [
  ...allTraps.filter((t) => t.group === g.name),
  ...((wins as Record<string, Win[]>)[g.id] ?? []).map(({ slip, gain, moves }) => ({
    name: `Si juega ${Math.floor(slip / 2) + 1}${slip % 2 ? '…' : '.'} ${moves.split(' ')[slip]}`, group: g.name, side: g.side, moves, slip, gain,
  })),
].sort((a, b) => Number(a.side !== g.side) - Number(b.side !== g.side))

/** Nombre de la posición más avanzada que la teoría reconoce. */
export function nameAt(moves: string[]): string | undefined {
  for (let n = moves.length; n > 0; n--) {
    const name = NAMES[moves.slice(0, n).join(' ')]
    if (name) return name
  }
}

let theory: Set<string> | undefined
/** Verdadero si la partida, jugada a jugada, sigue siendo teoría con nombre. */
export function isBook(moves: string[]): boolean {
  theory ??= new Set((data.groups as Group[]).flatMap((g) => g.lines.flatMap((l) => {
    const known = l.moves.split(' ').slice(0, l.book)
    return known.map((_, i) => known.slice(0, i + 1).join(' '))
  })))
  return theory.has(moves.join(' '))
}

/** Nombre sin el prefijo del grupo, para listas dentro de su ficha. */
export function shortName(line: Pick<Line, 'name'>, g: Group): string {
  const rest = line.name.startsWith(g.name) ? line.name.slice(g.name.length).replace(/^[:,]?\s*/, '') : line.name
  return rest || 'Línea principal'
}

/** Media jugada en la que se ofrece el gambito dentro de esta línea. */
export const offerOf = (g: Group, moves: string): number | undefined =>
  g.lines.find((l) => `${moves} `.startsWith(`${l.moves.split(' ').slice(0, l.offered).join(' ')} `))?.offered
