import { starters } from '../data/plays'

// v3: el grupo inicial pasó a ser el de llegar a 1000; la lista anterior sigue guardada en v1.
const KEY = 'gambitos.mias.v3'

function load(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? [...starters]
  } catch {
    return [...starters]
  }
}

/** Gambitos y mates que quieres entrenar, guardados en este navegador. */
class Picks {
  ids = $state(load())

  has = (id: string) => this.ids.includes(id)

  toggle(id: string) {
    this.set(this.has(id) ? this.ids.filter((i) => i !== id) : [...this.ids, id])
  }

  add(ids: string[]) {
    this.set([...new Set([...this.ids, ...ids])])
  }

  private set(ids: string[]) {
    this.ids = ids
    try {
      localStorage.setItem(KEY, JSON.stringify(ids))
    } catch {
      // Sin almacenamiento la lista dura lo que la pestaña.
    }
  }
}

export const picks = new Picks()
