import type { Report } from '../domain/report'

const KEY = 'gambitos.partidas.v1'
const API = 'https://api.chess.com/pub/player/'
const MAX_MONTHS = 4

export type Speed = '' | 'rapid' | 'blitz' | 'bullet'
interface ChessComGame { rules: string; time_class: string; pgn?: string }

async function getJson<T>(url: string): Promise<T> {
  let res: Response
  try {
    res = await fetch(url)
  } catch {
    throw new Error('No se pudo conectar con Chess.com. Usa la opción de pegar el PGN.')
  }
  if (res.status === 404) throw new Error('Chess.com no encuentra ese usuario. Revisa cómo está escrito.')
  if (!res.ok) throw new Error(`Chess.com rechazó la petición (${res.status}). Usa la opción de pegar el PGN.`)
  return res.json() as Promise<T>
}

/** Últimas partidas públicas de Chess.com, en un solo PGN. */
export async function fetchChessCom(user: string, speed: Speed, count: number): Promise<string> {
  const { archives } = await getJson<{ archives: string[] }>(`${API}${encodeURIComponent(user.trim().toLowerCase())}/games/archives`)
  const found: string[] = []
  // De una en una y de la más reciente a la más antigua, como pide Chess.com.
  for (const month of archives.toReversed().slice(0, MAX_MONTHS)) {
    const { games } = await getJson<{ games: ChessComGame[] }>(month)
    found.push(...games.toReversed().flatMap((g) => (g.pgn && g.rules === 'chess' && (!speed || g.time_class === speed) ? [g.pgn] : [])))
    if (found.length >= count) break
  }
  return found.slice(0, count).join('\n\n')
}

export function loadReports(): Report[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]')
  } catch {
    return []
  }
}

export function saveReports(reports: Report[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(reports))
  } catch {
    // Sin espacio el informe sigue en pantalla; solo no se recuerda.
  }
}
