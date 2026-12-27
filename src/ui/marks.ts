/** Momento clave de una línea; `ply` cuenta medias jugadas desde 1. */
export interface Mark { ply: number; kind: 'empieza' | 'falla' | 'gana' | 'fin'; tag: string; title: string }

export const moveNumber = (ply: number) => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'}`
