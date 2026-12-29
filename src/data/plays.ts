import type { Play } from '../domain/training'
import { boardAfter, core, coreOf, entryPly, findGroup, mainLines, mates, mateUrl, noteOf, offerOf, systems, titleOf, trapsOf, type Advice, type Group, type Trap } from './repertoire'
import data from './pack.json'

/** Jugadas con consejo, comprobadas con el motor: las que tienen `role` forman el grupo para llegar a 1000 y vienen elegidas. */
export const pack: Advice[] = [...core, ...data]
export const starters = pack.filter((p) => p.role).map((p) => p.id)

/** Los gambitos se identifican por su `id` y los mates por su nombre. */
export interface Card extends Play {
  title: string; kind: 'Gambito' | 'Apertura' | 'Mate'; url: string
  /** Jugadas hasta entrar, desde el principio. */
  entry: string[]
  /** Posición que la resume: el gambito ofrecido o el mate dado. */
  fen: string; last: string[]
  advice?: Advice
  idea?: string; plan?: string
}

const startsWith = (moves: string, start: string) => `${moves} `.startsWith(`${start} `)

function gambitCard(g: Group): Card {
  const root = coreOf(g.id)?.root ?? g.root
  const note = noteOf(g) ?? systems.find((s) => s.id === g.id)
  const traps = trapsOf(g).filter((t) => t.side === g.side)
  // Hay líneas de teoría que pasan por el mismo error que una trampa: también avisan.
  const slipOf = (moves: string) => traps.find((t) => startsWith(moves, t.moves.split(' ').slice(0, t.slip + 1).join(' ')))?.slip
  return {
    id: g.id, side: g.side, title: titleOf(g), kind: g.gambit ? 'Gambito' : 'Apertura', url: `#/g/${g.id}`, entry: root.split(' '), ...boardAfter(root),
    idea: note?.idea, plan: note?.plan,
    lines: [
      ...mainLines(g).map(({ moves, offered }) => ({ moves, offered: offered || entryPly(moves, root), slip: slipOf(moves) })),
      ...traps.map(({ moves, slip }) => ({ moves, slip, offered: offerOf(g, moves) || entryPly(moves, root) || slip })),
    ],
  }
}

const mateCard = ({ name, side, moves, slip }: Trap): Card => ({
  id: name, side, title: name, kind: 'Mate', url: mateUrl(name), entry: moves.split(' ').slice(0, slip), ...boardAfter(moves),
  lines: [{ moves, slip, offered: slip }],
})

export function findCard(id: string): Card | undefined {
  const mate = mates.find((m) => m.name === id)
  const group = mate ? undefined : findGroup(id)
  const card = mate ? mateCard(mate) : group && gambitCard(group)
  return card && { ...card, advice: pack.find((p) => p.id === id) }
}

const REPLIES: Record<string, string> = {
  e5: 'Si responde 1…e5', c5: 'Si responde 1…c5 (Siciliana)', e6: 'Si responde 1…e6 (Francesa)',
  c6: 'Si responde 1…c6 (Caro-Kann)', d5: 'Si responde 1…d5 (Escandinava)',
}

/** A qué situación pertenece: es lo que mira el jugador para saber cuál le conviene. */
export function situationOf({ side, entry: [first, reply] }: Card): string {
  if (side === 'b') return `Si abre 1.${first}`
  return first === 'e4' ? REPLIES[reply] ?? `Si responde 1…${reply}` : `Si abres 1.${first}`
}

/** "1.e4 e5 2.Bc4" */
export const numbered = (moves: string[]) => moves.map((san, i) => (i % 2 ? san : `${i / 2 + 1}.${san}`)).join(' ')
