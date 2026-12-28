<script lang="ts">
  // Cuántas jugadas de cada clase hizo cada uno.
  import { GRADES, type Grade } from '../domain/grade'
  import GradeBadge from './GradeBadge.svelte'

  const { rows }: { rows: { name: string; grades: Grade[] }[] } = $props()
  const all = Object.keys(GRADES) as Grade[]
  const count = (grades: Grade[], g: Grade) => grades.filter((x) => x === g).length
</script>

<div class="count">
  <table>
    <caption class="visually-hidden">Jugadas de cada clase</caption>
    <thead><tr><td></td>{#each all as g (g)}<th scope="col"><GradeBadge grade={g} /></th>{/each}</tr></thead>
    <tbody>
      {#each rows as row (row.name)}
        <tr><th scope="row">{row.name}</th>{#each all as g (g)}<td class={{ none: !count(row.grades, g) }}>{count(row.grades, g)}</td>{/each}</tr>
      {/each}
    </tbody>
  </table>
  <details>
    <summary>Qué significa cada símbolo</summary>
    <ul>{#each all as g (g)}<li><GradeBadge grade={g} decorative /><span><strong>{GRADES[g].name}.</strong> {GRADES[g].what}</span></li>{/each}</ul>
    <p>Los cortes son los que publica Chess.com. El motor y la fórmula no son los suyos, así que alguna jugada puede salir distinta que allí.</p>
  </details>
</div>

<style>
  .count { margin-bottom: 1.1rem; padding: 0.7rem 1rem; border-radius: var(--radius); background: var(--panel); }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-variant-numeric: tabular-nums; }
  th, td { padding: 0.2rem 0; text-align: center; font-weight: 600; }
  thead td { width: 3.4rem; }
  thead th { font-size: 1.2rem; }
  tbody th { text-align: left; }
  .none { color: var(--soft); font-weight: 400; }
  details { margin-top: 0.4rem; }
  summary { min-height: 2rem; align-content: center; color: var(--soft); cursor: pointer; }
  ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(19rem, 100%), 1fr)); gap: 0.6rem 1.5rem; margin: 0.4rem 0 0.8rem; padding: 0; list-style: none; }
  li { display: flex; gap: 0.6rem; line-height: 1.4; }
  li :global(svg) { width: 1.6rem; height: 1.6rem; }
  p { color: var(--soft); font-size: 0.9rem; max-width: 75ch; }
  @media (max-width: 560px) {
    .count { padding: 0.6rem; }
    thead td { width: 2.7rem; }
    th, td { font-size: 0.9rem; }
    thead th { font-size: 1rem; }
  }
</style>
