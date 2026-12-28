const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]

/** Saltos que necesita un caballo en cada casilla para dar jaque a ese rey, con el tablero vacío. 0: ya lo da. */
export function knightChecks(king: string): Map<string, number> {
  // El último salto sería comerse al rey: el jaque llega uno antes.
  const jumps = new Map([[king, -1]])
  // Un Map se puede ir llenando mientras se recorre: hace de cola.
  for (const [at, n] of jumps) for (const [x, y] of JUMPS) {
    const to = String.fromCharCode(at.charCodeAt(0) + x) + (+at[1] + y)
    if (/^[a-h][1-8]$/.test(to) && !jumps.has(to)) jumps.set(to, n + 1)
  }
  jumps.delete(king)
  return jumps
}
