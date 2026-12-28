import type { Result, Use, Where } from '../domain/usage'

const KEY = 'gambitos.uso.v1'
/** Contra el bot: que te lleven de la mano o descubrir solo qué ha salido. */
export type Help = 'guia' | 'sorpresa'
type Tries = Record<string, { seen: number; missed: number }>
/** `chances`: ocasiones de usar una de tus jugadas contra el bot. */
interface Stored { uses: Use[]; traps: Tries; chances: Tries; bot: Record<string, Record<Result, number>>; elo?: number; help?: Help }

function load(): Stored {
  const empty: Stored = { uses: [], traps: {}, chances: {}, bot: {} }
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

  private count(where: 'traps' | 'chances', id: string, clean: boolean) {
    const t = this.data[where][id] ?? { seen: 0, missed: 0 }
    this.data[where][id] = { seen: t.seen + 1, missed: t.missed + (clean ? 0 : 1) }
    this.save()
  }

  trap = (gambit: string, clean: boolean) => this.count('traps', gambit, clean)
  chance = (play: string, taken: boolean) => this.count('chances', play, taken)

  /** Últimos ajustes de la partida contra el bot. */
  prefer(elo: number, help: Help) {
    this.data.elo = elo
    this.data.help = help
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
