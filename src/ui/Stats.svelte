<script lang="ts">
  // Lo que practicas frente a lo que de verdad juegas.
  import { findGroup, groups, titleOf } from '../data/repertoire'
  import { tally, type Row } from '../domain/usage'
  import { progress } from '../infra/progress.svelte'
  import { usage } from '../infra/usage.svelte'

  const PAGE = 15
  let limit = $state(PAGE)

  const rows = $derived(tally(groups.filter((g) => g.gambit), progress.cards, usage.data.traps, usage.data.uses))
  const practice = $derived(rows.reduce((n, r) => n + r.practice, 0))
  const used = $derived(rows.reduce((n, r) => n + r.total, 0))
  const max = $derived(Math.max(5, ...rows.map((r) => Math.max(r.practice, r.total))))
  const unused = $derived(rows.filter((r) => r.practice && !r.total).slice(0, 5))
  const untrained = $derived(rows.filter((r) => r.total && !r.practice).slice(0, 5))
  const bots = $derived(Object.entries(usage.data.bot).sort((a, b) => +a[0] - +b[0]))

  const name = (r: Row) => titleOf(findGroup(r.id)!)
  const times = (n: number) => `${n} ${n === 1 ? 'vez' : 'veces'}`
  const where = (r: Row) => [[r.used.bot, 'con el bot'], [r.used.libre, 'metidas a mano'], [r.used.real, 'en tus partidas']]
    .filter(([n]) => n).map(([n, text]) => `${n} ${text}`).join(', ')
  const score = (r: Record<'win' | 'draw' | 'loss', number>) => `${r.win} G, ${r.draw} T, ${r.loss} P`
</script>

<h1>Estadísticas</h1>
{#if !rows.length}
  <div class="empty">
    <p>Todavía no hay nada que contar. Practica un gambito completo, juégalo contra el bot o pega tus partidas, y aquí verás la comparación.</p>
    <a class="btn main" href="#/bot">Jugar contra el bot</a>
    <a class="btn" href="#/">Practicar un gambito</a>
  </div>
{:else}
  <p class="intro">Has practicado gambitos {times(practice)} y los has jugado {times(used)}.</p>

  {#if unused.length || untrained.length}
    <div class="lists">
      {#if unused.length}
        <section>
          <h2>Practicas, pero no juegas</h2>
          <p>Ya te los sabes: pruébalos contra el bot.</p>
          <ul>{#each unused as r (r.id)}<li><a href="#/g/{r.id}">{name(r)}</a> <small>practicado {times(r.practice)}</small></li>{/each}</ul>
        </section>
      {/if}
      {#if untrained.length}
        <section>
          <h2>Juegas, pero no practicas</h2>
          <p>Aquí es donde más te rinde practicar.</p>
          <ul>{#each untrained as r (r.id)}<li><a href="#/g/{r.id}">{name(r)}</a> <small>jugado {times(r.total)}</small></li>{/each}</ul>
        </section>
      {/if}
    </div>
  {/if}

  <section>
    <h2>Práctica contra partida</h2>
    <table>
      <thead><tr><th scope="col">Gambito</th><th scope="col"><i class="practice"></i>Práctica</th><th scope="col"><i class="game"></i>Partida</th><th scope="col">Resultados</th></tr></thead>
      <tbody>
        {#each rows.slice(0, limit) as r (r.id)}
          <tr>
            <th scope="row"><a href="#/g/{r.id}">{name(r)}</a></th>
            <td data-label="Práctica">
              <div class="bar"><span class="practice" style="width:{(r.practice / max) * 100}%"></span><b>{r.practice}</b></div>
              {#if r.practice}<small>{Math.round((r.clean / r.practice) * 100)} % sin fallos</small>{/if}
            </td>
            <td data-label="Partida">
              <div class="bar"><span class="game" style="width:{(r.total / max) * 100}%"></span><b>{r.total}</b></div>
              {#if r.total}<small>{where(r)}</small>{/if}
            </td>
            <td data-label="Resultados">{r.results.win + r.results.draw + r.results.loss ? score(r.results) : 'Sin resultados'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="note">G ganadas, T tablas, P perdidas. Solo tienen resultado las partidas con el bot y las de «Mis partidas».</p>
    {#if rows.length > limit}<button class="btn" onclick={() => (limit += PAGE)}>Mostrar más ({rows.length - limit})</button>{/if}
  </section>
{/if}

{#if bots.length}
  <section>
    <h2>Contra el bot</h2>
    <ul class="bots">{#each bots as [elo, r] (elo)}<li><strong>{elo}</strong> {score(r)}</li>{/each}</ul>
  </section>
{/if}

<style>
  h1 { font-size: clamp(1.7rem, 3vw, 2.4rem); }
  h2 { font-size: 1.3rem; margin-bottom: 0.3rem; }
  .intro { margin: 0.4rem 0 1.6rem; font-size: 1.2rem; }
  .empty { display: flex; flex-wrap: wrap; gap: 1rem; max-width: 38rem; padding: 1rem 0; }
  section { margin-bottom: 2.2rem; }
  .lists { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(18rem, 100%), 1fr)); gap: 0 2.5rem; }
  ul { list-style: none; margin: 0.6rem 0 0; padding: 0; }
  li { padding: 0.4rem 0; border-bottom: 1px solid var(--rule); }
  small, .note { font-size: 0.9rem; color: var(--ink-soft); }
  .note { margin: 0.7rem 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 0.6rem; }
  thead th { padding: 0.5rem 1rem 0.5rem 0; border-bottom: 2px solid var(--ink); text-align: left; }
  thead i { display: inline-block; width: 0.75rem; height: 0.75rem; margin-right: 0.4rem; border-radius: 0.2rem; }
  tbody th { width: 24%; font-weight: 600; text-align: left; }
  tbody th, td { padding: 0.65rem 1rem 0.65rem 0; border-bottom: 1px solid var(--rule); vertical-align: top; }
  td { width: 29%; font-variant-numeric: tabular-nums; }
  td:last-child { width: 18%; }
  .bar { display: flex; align-items: center; gap: 0.5rem; padding-right: 2.5rem; }
  .bar span { height: 0.8rem; border-radius: 0 4px 4px 0; }
  .bar b { margin-right: -2.5rem; }
  .practice { background: #5566b8; }
  .game { background: #b06a00; }
  .bots li { display: flex; gap: 1rem; font-variant-numeric: tabular-nums; }
  @media (max-width: 700px) {
    thead { display: none; }
    tr { display: block; padding: 0.7rem 0; border-bottom: 1px solid var(--rule); }
    tbody th, td, td:last-child { display: block; width: auto; padding: 0.2rem 0; border: 0; }
    td::before { content: attr(data-label); margin-right: 0.6rem; font-size: 0.85rem; color: var(--ink-soft); }
  }
</style>
