<script lang="ts">
  // Ajustes del bot: fuerza y reloj.
  import { ELOS } from '../domain/bot'
  import { MINUTES } from '../domain/clock'

  let { elo = $bindable(), minutes = $bindable() }: { elo: number; minutes: number } = $props()
</script>

<div>
  <div class="times" role="group" aria-label="Tiempo para cada uno">
    {#each [0, ...MINUTES] as m (m)}
      <button type="button" class="btn" aria-pressed={minutes === m} onclick={() => (minutes = m)}>{m ? `${m} min` : 'Sin reloj'}</button>
    {/each}
  </div>
  <p>{minutes ? 'Puedes hacer premove: mueve mientras piensa el bot. No se puede deshacer.' : 'Sin prisa, y puedes deshacer jugadas.'}</p>
</div>
<label><span>Elo del bot <strong>{elo}</strong></span>
  <input type="range" min="0" max={ELOS.length - 1} value={ELOS.indexOf(elo)} aria-valuetext={String(elo)}
    oninput={(e) => (elo = ELOS[+e.currentTarget.value])} />
</label>

<style>
  .times { display: grid; grid-template-columns: 1.5fr 1fr 1fr 1fr; gap: 0.5rem; }
  .times .btn { padding-inline: 0.3rem; }
  p { margin-top: 0.5rem; color: var(--soft); font-size: 0.95rem; }
  label { display: grid; gap: 0.35rem; font-weight: 600; }
  label span { display: flex; justify-content: space-between; align-items: baseline; }
  label strong { font-size: 2rem; line-height: 1; font-variant-numeric: tabular-nums; }
  input { width: 100%; min-height: 2rem; cursor: pointer; }
</style>
