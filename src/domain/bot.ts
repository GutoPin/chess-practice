/** Una jugada candidata con su puntuación para quien mueve. */
export interface Candidate { move: string; score: number }

/** Por debajo de este Elo Stockfish no sabe jugar flojo: se simula con ruido. */
export const ENGINE_MIN_ELO = 1320
export const ELOS = [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1320, 1500, 1700, 1900, 2100, 2400]

/** Error típico en centipeones por Elo, medido con partidas entre niveles contra Stockfish 1320. */
const NOISE: [elo: number, noise: number][] = [[300, 500], [450, 400], [650, 290], [870, 220], [1155, 170], [1320, 141]]
const LIMIT = 1000

export function noiseFor(elo: number): number {
  const at = NOISE.findIndex(([e]) => elo <= e)
  if (at <= 0) return at ? NOISE.at(-1)![1] : NOISE[0][1]
  const [e0, n0] = NOISE[at - 1]
  const [e1, n1] = NOISE[at]
  return n0 + ((elo - e0) / (e1 - e0)) * (n1 - n0)
}

const gauss = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())

/** Elige como un jugador de ese nivel: ve el valor de cada jugada, pero borroso. */
export function chooseMove(candidates: Candidate[], elo: number, random = Math.random): string {
  const noise = noiseFor(elo)
  const seen = candidates.map((c) => ({ move: c.move, value: Math.max(-LIMIT, Math.min(LIMIT, c.score)) + gauss(random) * noise }))
  return seen.reduce((a, b) => (b.value > a.value ? b : a)).move
}
