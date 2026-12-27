import type { Result, Use, Where } from '../domain/usage'

const KEY = 'gambitos.uso.v1'
interface Stored { uses: Use[]; traps: Record<string, { seen: number; missed: number }>; bot: Record<string, Record<Result, number>>; elo?: number }

function load(): Stored {
  const empty: Stored = { uses: [], traps: {}, bot: {} }
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return empty
  }
}

/** Qué gambitos juegas y cuándo, guardado en este navegador. */
class Usage {
  data = $state(load())

  private save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data))
    } catch {
      // Sin almacenamiento la cuenta dura lo que la pestaña.
    }
  }

  /** Anota los gambitos de una partida; repetir la misma `key` no suma dos veces, solo actualiza el resultado. */
  game(key: string, where: Where, gambits: string[], result?: Result) {
    for (const gambit of gambits) {
      const known = this.data.uses.find((u) => u.key === key && u.gambit === gambit)
      if (known) known.result = result ?? known.result
      else this.data.uses.push({ key, gambit, where, at: Date.now(), result })
    }
    this.save()
  }

  trap(gambit: string, clean: boolean) {
    const t = this.data.traps[gambit] ?? { seen: 0, missed: 0 }
    this.data.traps[gambit] = { seen: t.seen + 1, missed: t.missed + (clean ? 0 : 1) }
    this.save()
  }

  /** Último nivel elegido. */
  setElo(elo: number) {
    this.data.elo = elo
    this.save()
  }

  /** Marcador contra el bot de cada Elo. */
  bot(elo: number, result: Result) {
    const score = this.data.bot[elo] ?? { win: 0, draw: 0, loss: 0 }
    this.data.bot[elo] = { ...score, [result]: score[result] + 1 }
    this.save()
  }
}

export const usage = new Usage()
