import { Chess, type Move } from 'chess.js'
import { nameAt, type Side } from '../data/repertoire'
import { formatScore, outlook, verdict, type Verdict } from '../domain/judge'
import { continuations, findNode, type TreeNode } from '../domain/tree'
import type { Result } from '../domain/usage'
import { analyse, botMove } from '../infra/engine'

export type Mode = 'ver' | 'practicar' | 'motor'
export type Tone = 'info' | 'bien' | 'duda' | 'mal'
export interface Entry { san: string; book: boolean; slips: string[] }
export interface MoveInput { from: string; to: string; promotion?: string }

interface Options {
  tree: TreeNode
  /** Árbol completo del gambito, para reconocer otras variantes. */
  family?: TreeNode
  side: Side
  mode: Mode
  fen?: string
  /** Ejercicio táctico: solo vale la solución (o cualquier mate). */
  puzzle?: boolean
  /** Acepta cualquier jugada que el motor vea tan buena como la esperada. */
  judged?: boolean
  /** Texto inicial, si el genérico no sirve. */
  intro?: string
  /** Qué has conseguido al llegar al final de la línea. */
  ending?: string
  /** Comentario para los momentos clave de la línea. */
  note?: (moves: string[]) => string | undefined
  onfinish?: (moves: string, clean: boolean) => void
}

const REPLY_MS = 420
const PLAY_MS = 900
/** Pausa mínima del rival, para poder ver qué movió. */
const BOT_MS = 450
const VERDICTS: Record<Verdict, string> = {
  buena: 'Buena jugada', imprecisa: 'Imprecisa', error: 'Error', grave: 'Error grave',
}

const pick = <T>(items: T[]) => items[Math.floor(Math.random() * items.length)]

/** Una partida de práctica: recorre el árbol, juzga las jugadas y responde. */
export class Session {
  mode = $state<Mode>('ver')
  side = $state<Side>('w')
  fen = $state('')
  /** Cambia en cada sincronización para que el tablero devuelva piezas rechazadas. */
  revision = $state(0)
  lastMove = $state<[string, string] | undefined>()
  entries = $state<Entry[]>([])
  slips = $state<string[]>([])
  feedback = $state<{ tone: Tone; text: string }>({ tone: 'info', text: '' })
  arrow = $state<[string, string] | undefined>()
  flash = $state<{ square: string; ok: boolean; n: number } | undefined>()
  finished = $state(false)
  mistakes = $state(0)
  thinking = $state(false)
  playing = $state(false)
  elo = $state(800)
  /** Cómo acabó la partida contra el motor. */
  result = $state<Result | undefined>()

  private game = new Chess()
  private opts!: Options
  private future: string[] = []
  private baseline: number | undefined
  /** Invalida temporizadores y análisis pendientes al cambiar de posición. */
  private token = 0

  constructor(opts: Options) {
    this.start(opts)
  }

  get moves() { return this.entries.map((e) => e.san) }
  get turn(): Side { return this.fen.split(' ')[1] as Side }
  get firstTurn(): Side { return (this.opts.fen?.split(' ')[1] ?? 'w') as Side }
  get name() { return this.opts.puzzle || this.opts.fen ? undefined : nameAt(this.moves) }
  get inCheck() { return this.fen ? new Chess(this.fen).inCheck() : false }
  get options() { return continuations(findNode(this.opts.family ?? this.opts.tree, this.moves)) }

  /** Lado que puede mover piezas ahora mismo. */
  get movable(): Side | undefined {
    if (this.mode === 'ver') return this.turn
    return this.finished || this.thinking || this.turn !== this.side ? undefined : this.side
  }

  get dests(): Map<string, string[]> {
    const map = new Map<string, string[]>()
    for (const m of new Chess(this.fen).moves({ verbose: true })) map.set(m.from, [...(map.get(m.from) ?? []), m.to])
    return map
  }

  start(opts: Options) {
    this.token++
    this.opts = opts
    this.mode = opts.mode
    this.side = opts.side
    this.game = opts.fen ? new Chess(opts.fen) : new Chess()
    this.entries = []
    this.slips = []
    this.future = []
    this.mistakes = 0
    this.finished = this.thinking = this.playing = false
    this.flash = this.baseline = this.result = undefined
    this.sync()
    this.feedback = {
      tone: 'info',
      text: opts.intro ? opts.intro
        : opts.puzzle ? 'Encuentra la mejor jugada.'
        : opts.mode === 'ver' ? 'Avanza con → o mueve las piezas tú mismo.'
        : `Juegas con ${opts.side === 'w' ? 'blancas' : 'negras'}. Haz la jugada del gambito.`,
    }
    if (this.mode === 'practicar') this.replyFromBook()
  }

  restart = () => this.start(this.opts)

  dispose() {
    this.token++
    this.playing = false
  }

  move(input: MoveInput | string) {
    if (!this.movable) return
    const trial = new Chess(this.fen)
    let move: Move
    try {
      move = trial.move(input)
    } catch {
      this.sync()
      this.feedback = { tone: 'duda', text: 'Esa jugada no es legal en esta posición.' }
      return
    }
    if (this.mode === 'motor') return void this.moveAgainstEngine(move)

    const known = this.node()?.children.has(move.san)
    const expected = continuations(this.node())[0]?.san
    // Si toca dar mate vale cualquiera, pero se anota la línea que se practicaba.
    const line = known || !expected ? undefined : [...this.moves, expected]
    if (known || (this.mode === 'practicar' && trial.isCheckmate() && (this.opts.puzzle || expected?.endsWith('#')))) {
      this.apply(move.san)
      this.mark(move.to, true)
      if (this.mode === 'ver') return this.describe()
      this.feedback = { tone: 'bien', text: `${move.san} es correcta.` }
      if (trial.isCheckmate()) return this.finish(line)
      return this.replyFromBook()
    }
    void this.reject(move)
  }

  hint() {
    const next = continuations(this.node())[0]
    if (!next || !this.movable) return
    if (this.mode === 'practicar') this.mistakes++
    this.point(next.san)
    this.feedback = { tone: 'duda', text: `La jugada es ${next.san}. Cuenta como fallo.` }
  }

  /** Siguiente jugada: la que ya se había recorrido o la variante principal. */
  private upcoming(): string | undefined {
    const node = this.node()
    const planned = this.future[this.entries.length]
    return planned && node?.children.has(planned) ? planned : continuations(node)[0]?.san
  }

  /** Línea entera que se vería avanzando desde aquí. */
  get path(): string[] {
    const path = this.moves
    let node = findNode(this.opts.tree, path)
    while (node?.children.size) {
      const planned = this.future[path.length]
      node = node.children.get(planned) ?? continuations(node)[0]
      path.push(node.san)
    }
    return path
  }

  next = () => {
    const san = this.upcoming()
    if (!san) return void (this.playing = false)
    this.apply(san)
    this.describe()
  }

  goTo(ply: number) {
    if (this.mode !== 'ver') return
    this.token++
    this.playing = false
    const moves = this.moves
    if (moves.length >= this.future.length) this.future = moves
    this.game.reset()
    this.entries = []
    while (this.entries.length < ply) {
      const san = moves[this.entries.length] ?? this.upcoming()
      if (!san) break
      this.push(san)
    }
    this.sync()
    this.describe()
  }

  togglePlay() {
    this.playing = !this.playing
    if (!this.playing) return
    if (!this.node()?.children.size) this.goTo(0)
    this.playing = true
    const tick = () => {
      if (!this.playing) return
      this.next()
      this.later(PLAY_MS, tick)
    }
    tick()
  }

  /** Deja la teoría y sigue la partida contra Stockfish desde aquí. */
  playOn() {
    this.token++
    this.mode = 'motor'
    this.finished = this.playing = false
    this.baseline = undefined
    this.arrow = undefined
    if (this.checkGameOver()) return
    this.feedback = { tone: 'info', text: 'Sigue la partida: el motor responde y valora tus jugadas.' }
    if (this.turn === this.side) void this.measure()
    else void this.replyFromEngine()
  }

  resign() {
    this.token++
    this.thinking = false
    this.finished = true
    this.feedback = { tone: 'info', text: 'Te rendiste.' }
  }

  undo() {
    if (this.mode !== 'motor' || this.thinking) return
    this.token++
    const count = this.turn === this.side ? 2 : 1
    if (this.entries.length < count) return
    for (let i = 0; i < count; i++) {
      this.game.undo()
      this.entries.pop()
    }
    this.finished = false
    this.result = undefined
    this.sync()
    this.feedback = { tone: 'info', text: 'Jugada deshecha. Prueba otra idea.' }
    if (this.turn === this.side) void this.measure()
    else void this.replyFromEngine()
  }

  private node = () => findNode(this.opts.tree, this.moves)

  private later(ms: number, run: () => void) {
    const token = this.token
    setTimeout(() => { if (token === this.token) run() }, ms)
  }

  private push(san: string) {
    this.game.move(san)
    const book = this.mode !== 'motor' && !!findNode(this.opts.tree, [...this.moves, san])?.book
    this.entries.push({ san, book, slips: this.slips })
    this.slips = []
  }

  private apply(san: string) {
    this.push(san)
    this.sync()
  }

  private sync() {
    this.fen = this.game.fen()
    const last = this.game.history({ verbose: true }).at(-1)
    this.lastMove = last && [last.from, last.to]
    this.arrow = undefined
    this.revision++
  }

  private mark(square: string, ok: boolean) {
    this.flash = { square, ok, n: (this.flash?.n ?? 0) + 1 }
  }

  private point(san: string) {
    const move = new Chess(this.fen).move(san)
    this.arrow = [move.from, move.to]
  }

  private describe() {
    const last = this.entries.at(-1)
    this.feedback = !last
      ? { tone: 'info', text: 'Posición inicial.' }
      : this.opts.note?.(this.moves) ? { tone: 'duda', text: this.opts.note(this.moves)! }
      : this.opts.ending && this.node()?.children.size === 0 ? { tone: 'bien', text: this.opts.ending }
      : { tone: 'info', text: last.book ? (this.name ?? 'Jugada de teoría.') : 'Continuación recomendada por el motor.' }
  }

  private replyFromBook() {
    const options = continuations(this.node())
    if (!options.length) return this.finish()
    if (this.turn === this.side) return
    this.later(REPLY_MS, () => {
      this.apply(pick(options).san)
      if (!this.node()?.children.size) return this.finish()
      const note = this.opts.note?.(this.moves)
      if (note) this.feedback = { tone: 'duda', text: note }
    })
  }

  private finish(line = this.moves) {
    this.finished = true
    const clean = this.mistakes === 0
    this.feedback = clean
      ? { tone: 'bien', text: this.opts.puzzle || this.opts.judged ? '¡Resuelto!' : '¡Línea completa sin fallos!' }
      : { tone: 'duda', text: `Terminado con ${this.mistakes} ${this.mistakes === 1 ? 'fallo' : 'fallos'}. Repítelo para fijarlo.` }
    if (this.opts.ending) this.feedback.text += ` ${this.opts.ending}`
    this.opts.onfinish?.(line.join(' '), clean)
  }

  private async reject(move: Move) {
    const token = ++this.token
    this.playing = false
    const before = this.fen
    const after = new Chess(move.after)
    const expected = continuations(this.node())[0]?.san
    if (this.mode === 'practicar') {
      this.mistakes++
      this.slips.push(move.san)
    }
    this.sync()
    this.mark(move.to, false)
    // Al segundo fallo en la misma jugada se enseña la respuesta.
    if (this.slips.length > 1 && expected) this.point(expected)

    if (this.opts.puzzle) {
      this.feedback = { tone: 'mal', text: `${move.san} no es la solución. Prueba otra.` }
      return
    }
    const sibling = findNode(this.opts.family ?? this.opts.tree, [...this.moves, move.san])
    if (sibling?.book) {
      const name = nameAt([...this.moves, move.san])
      this.feedback = { tone: 'duda', text: `${move.san} también es teoría${name ? ` (${name})` : ''}, pero esta línea sigue otro camino.` }
      return
    }
    if (!expected) {
      this.feedback = { tone: 'info', text: 'La línea acaba aquí. Puedes seguir contra el motor.' }
      return
    }
    this.feedback = { tone: 'mal', text: this.opts.judged ? `Valorando ${move.san}…` : `${move.san} no es de esta línea. Analizando…` }
    // Aquí la jugada puede acabar aceptada: no se admite otra hasta saberlo.
    this.thinking = !!this.opts.judged
    try {
      const best = await analyse(before)
      const reply = after.isGameOver()
        ? { score: after.isCheckmate() ? -10000 : 0, best: '' }
        : await analyse(move.after)
      if (token !== this.token) return
      const loss = best.score + reply.score
      const kind = verdict(loss)
      if (this.opts.judged && kind === 'buena') {
        this.mistakes--
        this.slips.pop()
        this.apply(move.san)
        this.mark(move.to, true)
        return this.finish()
      }
      const answer = reply.best && loss > 90 ? ` El rival contesta ${after.move(reply.best).san}.` : ''
      this.feedback = kind === 'buena'
        ? { tone: 'duda', text: `${move.san} es jugable (${formatScore(-reply.score)}), pero no es la línea que practicas.` }
        : { tone: 'mal', text: `${move.san}: ${VERDICTS[kind].toLowerCase()}, te deja en ${formatScore(-reply.score)} (${outlook(-reply.score).toLowerCase()}).${answer}` }
    } catch {
      if (token === this.token) this.feedback = { tone: 'mal', text: `${move.san} no es la jugada esperada. Prueba otra.` }
    } finally {
      if (token === this.token) this.thinking = false
    }
  }

  private checkGameOver(): boolean {
    if (!this.game.isGameOver()) return false
    this.finished = true
    const won = this.game.isCheckmate() && this.turn !== this.side
    this.result = won ? 'win' : this.game.isCheckmate() ? 'loss' : 'draw'
    this.feedback = this.game.isCheckmate()
      ? { tone: won ? 'bien' : 'mal', text: won ? '¡Jaque mate! Ganaste.' : 'Jaque mate. Ganó el motor.' }
      : { tone: 'info', text: 'Tablas.' }
    return true
  }

  /** Guarda cuánto vale la posición antes de que muevas, para medir tu jugada. */
  private async measure() {
    const token = this.token
    try {
      const { score } = await analyse(this.fen)
      if (token === this.token) this.baseline = score
    } catch { /* Sin motor no hay valoración; replyFromEngine avisa. */ }
  }

  private async moveAgainstEngine(move: Move) {
    this.token++
    const before = this.baseline
    this.baseline = undefined
    this.apply(move.san)
    if (!this.checkGameOver()) await this.replyFromEngine({ move, before })
  }

  private async replyFromEngine(judge?: { move: Move; before: number | undefined }) {
    const token = this.token
    this.thinking = true
    try {
      if (judge) {
        const { score } = await analyse(this.fen)
        if (token !== this.token) return
        if (judge.before !== undefined) {
          const kind = verdict(judge.before + score)
          this.mark(judge.move.to, kind === 'buena' || kind === 'imprecisa')
          this.feedback = {
            tone: kind === 'buena' ? 'bien' : kind === 'imprecisa' ? 'duda' : 'mal',
            text: `${judge.move.san}: ${VERDICTS[kind].toLowerCase()} (${formatScore(-score)}: ${outlook(-score).toLowerCase()}).`,
          }
        } else this.feedback = { tone: 'info', text: `${judge.move.san}: ${formatScore(-score)}: ${outlook(-score).toLowerCase()}.` }
      }
      const [best] = await Promise.all([botMove(this.fen, this.elo), new Promise((done) => setTimeout(done, BOT_MS))])
      if (token !== this.token) return
      this.apply(new Chess(this.fen).move(best).san)
      if (!this.checkGameOver()) void this.measure()
    } catch {
      if (token === this.token) this.feedback = { tone: 'mal', text: 'El motor no cargó. Recarga la página para volver a intentarlo.' }
    } finally {
      if (token === this.token) this.thinking = false
    }
  }
}
