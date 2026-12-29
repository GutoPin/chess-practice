type Side = 'w' | 'b'

/** Minutos para toda la partida, sin incremento. */
export const MINUTES = [1, 3, 10]
const LOW_MS = 10_000

/** "3:00"; con menos de diez segundos, también las décimas. */
export function clockText(ms: number): string {
  if (ms < LOW_MS) return `0:0${(Math.floor(ms / 100) / 10).toFixed(1)}`
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export const isLow = (ms: number) => ms < LOW_MS

/** Si al otro se le acaba el tiempo, solo gana quien aún podría dar mate: rey solo, o con un alfil o un caballo, son tablas. */
export function canMate(fen: string, side: Side): boolean {
  const own = fen.split(' ')[0].replace(side === 'w' ? /[^QRBNP]/g : /[^qrbnp]/g, '')
  return !/^[bn]?$/i.test(own)
}

const MOVES_AHEAD = 60
/** Una persona pensaría más con 10 minutos, pero esperar aburre. */
const MAX_THINK = 4000

const BY_HEART = 0.3

/** Lo que tarda el bot en mover: una parte de lo que le queda, así se da prisa cuando le falta tiempo. `known`: se la sabe de memoria. */
export const thinkTime = (left: number, known = false, random = Math.random) =>
  Math.min(MAX_THINK, (left / MOVES_AHEAD) * (0.4 + 1.2 * random())) * (known ? BY_HEART : 1)
