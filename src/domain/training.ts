import { indexLines, type Hit } from './finder'
import type { Verdict } from './judge'

type Side = 'w' | 'b'
/** `offered`: medias jugadas hasta entrar. `slip`: índice de la jugada con la que falla el rival. */
export interface PlayLine { moves: string; offered: number; slip?: number }
/** Un gambito o un mate que el jugador quiere aprender a usar en partida. */
export interface Play { id: string; side: Side; lines: PlayLine[] }

type Step = Hit<PlayLine & { play: Play }>
export interface Tip {
  /** `entrar`: camino hasta ofrecerlo. `dentro`: ya está jugado. `ahora`: el rival acaba de fallar. */
  kind: 'entrar' | 'dentro' | 'ahora'
  id: string
  san: string
  /** Lo que falta para entrar, contando esta jugada. */
  path: string[]
  /** El fallo fue la última jugada del rival. */
  fresh: boolean
}

/** Si el rival cayera siempre, jugarías de memoria sin mirar. */
const FALL = 0.75

const nextOf = (s: Step) => s.moves[s.ply]
const slipped = (s: Step) => s.line.slip !== undefined && s.ply > s.line.slip

/** Rival con guion: lleva la partida hacia una de tus jugadas y anota si la aprovechas. */
export class Trainer {
  /** Qué ocasiones salieron en esta partida y si se aprovecharon. Solo cuenta la primera vez de cada una. */
  readonly chances = new Map<string, boolean>()
  private find: (fen: string) => Step[]
  /** Línea que sigue el rival mientras la partida no se salga de ella. */
  private line?: PlayLine
  private pending: string[] = []

  constructor(plays: Play[], readonly target: Play, private onchance?: (id: string, taken: boolean) => void, private random = Math.random) {
    this.find = indexLines(plays.filter((p) => p.side === target.side).flatMap((play) => play.lines.map((l) => ({ ...l, play }))))
  }

  private steps = (fen: string) => this.find(fen).filter((s) => nextOf(s))
  private pick = <T>(items: T[]): T => items[Math.floor(this.random() * items.length)]

  /** La línea en curso si sigue viva; si no, una del objetivo; si no, una de cualquier otra jugada. */
  private choose(steps: Step[]): Step {
    const same = steps.find((s) => this.line && s.line.moves === this.line.moves)
    if (same) return same
    const plays = [...new Set(steps.map((s) => s.line.play))]
    const play = plays.includes(this.target) ? this.target : this.pick(plays)
    const own = steps.filter((s) => s.line.play === play)
    // Los errores del rival son pocos entre tanta teoría: se les da la mitad de las veces.
    const traps = own.filter((s) => s.line.slip !== undefined && s.line.slip >= s.ply)
    const theory = own.filter((s) => s.line.slip === undefined)
    return this.pick(!theory.length || (traps.length && this.random() < 0.5) ? traps.length ? traps : own : theory)
  }

  /** Qué contesta el rival; nada si aquí ya no hay guion y le toca pensar al motor. */
  reply(fen: string): string | undefined {
    const steps = this.steps(fen)
    if (!steps.length) return
    const step = this.choose(steps)
    if (step.line.slip === step.ply && this.random() >= FALL) {
      const sound = steps.filter((s) => s.line.slip !== s.ply && nextOf(s) !== nextOf(step))
      this.line = sound.length ? this.pick(sound).line : undefined
      return this.line && nextOf(sound.find((s) => s.line === this.line)!)
    }
    this.line = step.line
    return nextOf(step)
  }

  /** Qué conviene hacer cuando te toca, con lo urgente primero. */
  tip(fen: string): Tip | undefined {
    const steps = this.steps(fen)
    const urgent = steps.find(slipped)
    if (urgent) return { kind: 'ahora', id: urgent.line.play.id, san: nextOf(urgent), path: [], fresh: urgent.ply === urgent.line.slip! + 1 }
    if (!steps.length) return
    const { line, moves, ply } = this.guide(steps)
    return { kind: ply < line.offered ? 'entrar' : 'dentro', id: line.play.id, san: moves[ply], path: moves.slice(ply, line.offered), fresh: false }
  }

  /** Para guiar no se sortea: siempre el mismo camino mientras no cambie la partida. */
  private guide(steps: Step[]): Step {
    return steps.find((s) => s.line.moves === this.line?.moves) ?? steps.find((s) => s.line.play === this.target) ?? steps[0]
  }

  /** Jugadas elegidas que aún pueden salir desde aquí. */
  alive = (fen: string) => [...new Set(this.steps(fen).map((s) => s.line.play.id))]

  /** Tu jugada: si sigue alguna de tus líneas, si aún estás entrando o ya dentro; 'fuera' si dejaste pasar una ocasión. */
  played(fen: string, san: string, mate = false): 'entrar' | 'dentro' | 'fuera' | undefined {
    const steps = this.steps(fen)
    const ready = steps.filter(slipped)
    const known = steps.filter((s) => nextOf(s) === san)
    this.pending = []
    if (ready.length) {
      const taken = known.filter(slipped)
      const done = mate ? ready : taken.filter((s) => s.ply + 1 === s.moves.length)
      if (done.length) this.score(done.map((s) => s.line.play.id), true)
      else if (!taken.length) {
        this.pending = ready.map((s) => s.line.play.id)
        return 'fuera'
      }
    }
    if (known.length) return known.some((s) => s.ply < s.line.offered) ? 'entrar' : 'dentro'
  }

  /** Veredicto del motor sobre una jugada 'fuera': si es igual de buena también vale. */
  judged(kind?: Verdict) {
    if (this.pending.length) this.score(this.pending, kind === 'buena')
    this.pending = []
  }

  private score(ids: string[], taken: boolean) {
    for (const id of new Set(ids)) if (!this.chances.has(id)) {
      this.chances.set(id, taken)
      this.onchance?.(id, taken)
    }
  }
}
