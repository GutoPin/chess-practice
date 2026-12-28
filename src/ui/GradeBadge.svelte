<script lang="ts">
  // Símbolo de una jugada. Dibujos propios; el pulgar, el libro y la marca son trazos de Lucide (ISC).
  import { GRADES, type Grade } from '../domain/grade'

  const DARK = '#2b1d08'
  /** La exclamación va dibujada: con la letra, en pequeño, el punto se pega y «!!» parece «II». */
  const bang = (x: number) => `M${x - 1.8} 4.6h3.6l-.7 9h-2.2zM${x - 1.7} 17.6a1.7 1.7 0 1 0 3.4 0a1.7 1.7 0 1 0-3.4 0z`
  const LOOK: Record<Grade, { fill: string; text?: string; path?: string; solid?: boolean; ink?: string }> = {
    brillante: { fill: '#0b8f86', path: bang(8.7) + bang(15.3), solid: true },
    gran: { fill: '#3f78b5', path: bang(12), solid: true },
    mejor: { fill: '#4f8a26', path: 'm12 3.6 2.5 5.3 5.8.7-4.3 4 1.2 5.7-5.2-2.9-5.2 2.9 1.2-5.7-4.3-4 5.8-.7z', solid: true },
    excelente: { fill: '#4f8a26', path: 'M7 10v12M15 5.9 14 10h5.8a2 2 0 0 1 2 2.6l-2.4 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.8a2 2 0 0 0 1.8-1.1L12 2a3.1 3.1 0 0 1 3 3.9z' },
    buena: { fill: '#64804f', path: 'M20 6 9 17l-5-5' },
    teoria: { fill: '#8f653b', path: 'M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z' },
    truco: { fill: '#8a55b8', text: '!?' },
    imprecisa: { fill: '#f4c542', text: '?!', ink: DARK },
    error: { fill: '#f39344', text: '?', ink: DARK },
    omision: { fill: '#e0584a', path: 'M18 6 6 18M6 6l12 12' },
    grave: { fill: '#c4200f', text: '??' },
  }
  const { grade, decorative = false }: { grade: Grade; decorative?: boolean } = $props()
  const look = $derived(LOOK[grade])
</script>

<svg viewBox="0 0 24 24" role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : GRADES[grade].name}>
  {#if !decorative}<title>{GRADES[grade].name}</title>{/if}
  <circle cx="12" cy="12" r="12" fill={look.fill} />
  {#if look.text}
    <text x="12" y="17.6" fill={look.ink ?? '#fff'}>{look.text}</text>
  {:else}
    <path d={look.path} transform={look.solid ? undefined : 'translate(5.4 5.4) scale(0.55)'} fill={look.solid ? '#fff' : 'none'} stroke={look.solid ? 'none' : '#fff'} />
  {/if}
</svg>

<style>
  svg { flex: none; width: 1.25em; height: 1.25em; border-radius: 50%; vertical-align: -0.28em; }
  text { font: 800 16px/1 'Rubik Variable', sans-serif; text-anchor: middle; letter-spacing: -0.5px; }
  path { stroke-width: 3.4; stroke-linecap: round; stroke-linejoin: round; }
</style>
