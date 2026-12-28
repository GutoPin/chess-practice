import { keyOf } from '../domain/finder'

const KEY = 'gambitos.errores.v1'

function load(): string[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

/** Errores tuyos ya resueltos, por posición: el mismo error en otra partida tampoco vuelve a salir. */
class Solved {
  private keys = $state(load())

  has = (fen: string) => this.keys.includes(keyOf(fen))

  add(fen: string) {
    if (this.has(fen)) return
    this.keys.push(keyOf(fen))
    try {
      localStorage.setItem(KEY, JSON.stringify(this.keys))
    } catch {
      // Sin almacenamiento la lista dura lo que la pestaña.
    }
  }
}

export const solved = new Solved()
