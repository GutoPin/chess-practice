const KEY = 'gambitos.records.v1'

function load(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Mejor marca de cada prueba de agilidad, guardada en este navegador. */
class Records {
  best = $state(load())

  /** Devuelve true si es un récord nuevo. */
  save(drill: string, score: number): boolean {
    if (score <= (this.best[drill] ?? 0)) return false
    this.best[drill] = score
    try {
      localStorage.setItem(KEY, JSON.stringify(this.best))
    } catch {
      // Sin almacenamiento el récord dura lo que la pestaña.
    }
    return true
  }
}

export const records = new Records()
