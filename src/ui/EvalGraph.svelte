<script lang="ts">
  // Ventaja a lo largo de la partida; cada punto es un error que se puede entrenar.
  import { formatScore } from '../domain/judge'
  import type { Mistake, Report } from '../domain/report'

  const { report, done, onpick }: { report: Report; done: (m: Mistake) => boolean; onpick: (index: number) => void } = $props()

  const W = 600
  const H = 90
  const last = $derived(Math.max(1, report.evals.length - 1))
  const x = (ply: number) => (ply / last) * W
  const y = (cp: number) => H / 2 - (cp / 1000) * (H / 2 - 4)
  const line = $derived(report.evals.map((cp, i) => `${x(i).toFixed(1)},${y(cp).toFixed(1)}`).join(' '))

  let hover = $state<number>()
  function track(e: PointerEvent) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    hover = Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / box.width) * last)))
  }
</script>

<div class="graph" role="group" aria-label="Ventaja durante la partida" onpointermove={track} onpointerleave={() => (hover = undefined)}>
  <svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" aria-hidden="true">
    <polygon points="0,{H / 2} {line} {W},{H / 2}" />
    <line x1="0" x2={W} y1={H / 2} y2={H / 2} />
    <polyline points={line} />
  </svg>
  {#if hover !== undefined}
    <span class="cross" style="left:{(hover / last) * 100}%"></span>
    <span class="tip" style={hover > last / 2 ? `right:${100 - (hover / last) * 100}%` : `left:${(hover / last) * 100}%`}>
      {hover ? `Jugada ${Math.ceil(hover / 2)}` : 'Inicio'}: {formatScore(report.evals[hover])}
    </span>
  {/if}
  {#each report.mistakes as m, i (m.ply)}
    <button class={{ done: done(m) }} style="left:{((m.ply + 1) / last) * 100}%;top:{(y(report.evals[m.ply + 1]) / H) * 100}%"
      aria-label="{done(m) ? 'Repetir' : 'Entrenar'} el error de la jugada {Math.floor(m.ply / 2) + 1}, {m.played}" onclick={() => onpick(i)}></button>
  {/each}
</div>

<style>
  .graph { position: relative; height: 5.6rem; background: var(--rail); border-radius: 0.35rem; touch-action: pan-y; }
  svg { display: block; width: 100%; height: 100%; }
  polygon { fill: var(--raised); }
  polyline { fill: none; stroke: var(--text); stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke; }
  line { stroke: var(--line); stroke-width: 1; vector-effect: non-scaling-stroke; }
  .cross { position: absolute; inset-block: 0; width: 1px; background: var(--soft); pointer-events: none; }
  .tip { position: absolute; top: 0.2rem; z-index: 2; margin-inline: 0.4rem; padding: 0.1rem 0.5rem; border-radius: 0.3rem; background: var(--text); color: var(--rail); font-size: 0.85rem; white-space: nowrap; pointer-events: none; }
  /* Zona táctil de 28 px alrededor de un punto de 12 px. */
  button { position: absolute; width: 28px; height: 28px; padding: 0; border: 0; background: none; transform: translate(-50%, -50%); cursor: pointer; }
  button::before { content: ''; position: absolute; inset: 8px; border-radius: 50%; background: var(--bad); box-shadow: 0 0 0 2px var(--rail); transition: transform 120ms var(--ease); }
  .done::before { background: var(--good); }
  button:hover::before { transform: scale(1.4); }
</style>
