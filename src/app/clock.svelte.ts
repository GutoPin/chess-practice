import type { Side } from '../data/repertoire'

const TICK_MS = 100

/** Reloj de ajedrez. Nadie gasta tiempo hasta que los dos han movido una vez. */
export class Clock {
  left = $state<Record<Side, number>>({ w: 0, b: 0 })
  running = $state<Side | undefined>()

  private over = false
  private presses = 0
  private since = 0
  private timer: ReturnType<typeof setInterval> | undefined

  constructor(readonly minutes: number, private onflag: (side: Side) => void) {
    this.left = { w: minutes * 60_000, b: minutes * 60_000 }
  }

  /** Alguien acaba de mover y ahora gasta `turn`. Antes hay que llamar a `tick`, por si la jugada llegó tarde. */
  press(turn: Side) {
    if (this.over || ++this.presses < 2) return
    this.running = turn
    this.since = Date.now()
    this.timer ??= setInterval(() => this.tick(), TICK_MS)
  }

  /** Descuenta lo que ha pasado de verdad: con la pestaña oculta el navegador llama menos veces. */
  tick() {
    const side = this.running
    if (!side) return
    const now = Date.now()
    this.left[side] = Math.max(0, this.left[side] - (now - this.since))
    this.since = now
    if (this.left[side]) return
    this.stop()
    this.onflag(side)
  }

  stop() {
    this.over = true
    this.running = undefined
    clearInterval(this.timer)
  }
}
