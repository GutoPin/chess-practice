<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Session } from '../app/session.svelte'
  import { groups, shortName, titleOf } from '../data/repertoire'
  import { buildTree } from '../domain/tree'
  import { progress } from '../infra/progress.svelte'
  import Table from './Table.svelte'

  const all = groups.flatMap((g) => g.lines.map((line) => ({ g, line })))
  const queue = $derived(all.filter(({ line }) => progress.due(line.moves)))
  const learned = $derived(all.filter(({ line }) => progress.learned(line.moves)).length)

  let current = $state.raw<(typeof all)[number]>()
  let session = $state.raw<Session>()

  function next() {
    session?.dispose()
    // Si solo queda la que acabas de fallar, vuelve a salir.
    current = queue.find((item) => item !== current) ?? queue[0]
    session = current && new Session({
      tree: buildTree([current.line]), family: buildTree(current.g.lines), side: current.g.side, mode: 'practicar',
      onfinish: (moves, clean) => progress.record(moves, clean),
    })
  }
  next()
  onDestroy(() => session?.dispose())
</script>

{#if session && current}
  <h1>Repaso</h1>
  <p class="line">{titleOf(current.g)}: {shortName(current.line, current.g)}. {queue.length} por repasar, {learned} aprendidas.</p>
  <Table {session} title={titleOf(current.g)}>
    {#snippet done()}<button class="btn main" onclick={next}>Siguiente línea</button>{/snippet}
  </Table>
{:else}
  <div class="empty">
    <h1>Nada que repasar por ahora</h1>
    <p>Cada línea que practiques vuelve aquí: a los días si la aciertas, el mismo día si fallas. Llevas {learned} aprendidas.</p>
    <a class="btn main" href="#/gambitos">Elegir un gambito</a>
  </div>
{/if}

<style>
  .line { margin: 0.3rem 0 1.1rem; color: var(--soft); }
  .empty { display: grid; justify-items: start; gap: 1rem; max-width: 36rem; padding: 3rem 0; }
</style>
