<script lang="ts">
  import { knightChecks } from '../domain/knight'
  import MiniBoard from './MiniBoard.svelte'

  let king = $state('a1')
  const checks = $derived(knightChecks(king))
  const squares = Array.from({ length: 64 }, (_, i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8)))
  /** Tablero con solo ese rey. */
  const fen = $derived(Array.from({ length: 8 }, (_, y) => {
    const x = +king[1] === 8 - y ? king.charCodeAt(0) - 97 : -1
    return x < 0 ? '8' : `${x || ''}K${7 - x || ''}`
  }).join('/'))
  const say = (sq: string) => (sq === king ? `${sq}, tu rey` : checks.get(sq) ? `${sq}, jaque en ${checks.get(sq)}` : `${sq}, ya da jaque`)
</script>

<div class="map">
  <MiniBoard {fen} side="w" last={[]} />
  <div class="grid" role="group" aria-label="Elige la casilla de tu rey">
    {#each squares as sq, i (sq)}
      <button aria-label={say(sq)} aria-pressed={sq === king} onclick={() => (king = sq)}>
        {#if sq !== king}<span class="n{Math.min(checks.get(sq)!, 3)}">{checks.get(sq)}</span>{/if}
        {#if i % 8 === 0}<small class="rank">{sq[1]}</small>{/if}
        {#if i >= 56}<small class="file">{sq[0]}</small>{/if}
      </button>
    {/each}
  </div>
</div>
<ul>
  <li><span class="n0">0</span> ya da jaque</li>
  <li><span class="n1">1</span> jaque en el próximo salto</li>
  <li><span class="n2">2</span> le faltan dos</li>
  <li><span class="n3">3</span> o más: estás tranquilo</li>
</ul>

<style>
  .map { position: relative; }
  .grid { position: absolute; inset: 0; display: grid; grid-template: repeat(8, minmax(0, 1fr)) / repeat(8, minmax(0, 1fr)); }
  button { position: relative; display: grid; place-items: center; padding: 0; border: 0; background: none; cursor: pointer; }
  button:focus-visible { outline-offset: -4px; }
  button:hover { background: rgb(247 197 60 / 0.45); }
  span { display: grid; place-items: center; width: 1.9rem; aspect-ratio: 1; border-radius: 50%; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; }
  button span { width: 62%; font-size: clamp(0.85rem, 2.4cqi, 1.2rem); }
  .n0 { background: #7d1e13; color: #fff; }
  .n1 { background: #ffab6b; color: #2b1408; }
  .n2 { background: #fcf6f2; color: #2b1d18; }
  .n3 { background: #2f6b2b; color: #fff; }
  small { position: absolute; font-size: 0.7rem; font-weight: 700; line-height: 1; color: #3b1a12; }
  .rank { top: 0.15rem; left: 0.2rem; }
  .file { right: 0.2rem; bottom: 0.15rem; }
  ul { display: flex; flex-wrap: wrap; gap: 0.5rem 1.2rem; list-style: none; margin: 0.9rem 0 0; padding: 0; }
  li { display: flex; align-items: center; gap: 0.5rem; }
</style>
