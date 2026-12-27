export type Verdict = 'buena' | 'imprecisa' | 'error' | 'grave'

/** Clasifica una jugada según los centipeones que pierde frente a la mejor. */
export function verdict(loss: number): Verdict {
  if (loss <= 35) return 'buena'
  if (loss <= 90) return 'imprecisa'
  return loss <= 200 ? 'error' : 'grave'
}

export type Soundness = 'solido' | 'jugable' | 'arriesgado'

/** `score`: centipeones vistos desde quien juega el gambito. */
export function soundness(score: number): Soundness {
  if (score >= -40) return 'solido'
  return score >= -120 ? 'jugable' : 'arriesgado'
}

export function formatScore(cp: number): string {
  if (Math.abs(cp) >= 10000) return cp > 0 ? 'mate a favor' : 'mate en contra'
  if (Math.abs(cp) < 5) return '0,0'
  return (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1).replace('.', ',')
}

/** La puntuación en palabras, para quien no lee centipeones. */
export function outlook(cp: number): string {
  if (Math.abs(cp) >= 10000) return cp > 0 ? 'Tienes mate' : 'Te dan mate'
  if (Math.abs(cp) <= 50) return 'Igualado'
  if (Math.abs(cp) <= 120) return cp > 0 ? 'Algo mejor' : 'Algo peor'
  return cp > 0 ? 'Vas ganando' : 'Vas perdiendo'
}
