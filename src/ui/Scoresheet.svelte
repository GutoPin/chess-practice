<script lang="ts">
  import type { Entry, Session } from '../app/session.svelte'

  import GradeBadge from './GradeBadge.svelte'
  import type { Mark } from './marks'

  const { session, marks = [] }: { session: Session; marks?: Mark[] } = $props()

  interface Cell { entry?: Entry; ply: number; slips: string[] }

  // Filas de planilla; si empiezan las negras, la primera casilla queda vacía.
  const rows = $derived.by(() => {
    const cells: (Cell | null)[] = session.entries.map((entry, i) => ({ entry, ply: i + 1, slips: entry.slips }))
    if (session.slips.length) cells.push({ ply: -1, slips: session.slips })
    if (session.firstTurn === 'b') cells.unshift(null)
    return Array.from({ length: Math.max(8, Math.ceil(cells.length / 2)) }, (_, i) => [cells[i * 2], cells[i * 2 + 1]])
  })

  let sheet: HTMLDivElement
  $effect(() => {
    void session.entries.length
    void session.slips.length
    const row = [...sheet.querySelectorAll<HTMLElement>('.san, s')].at(-1)?.closest('tr')
    if (row) sheet.scrollTop = Math.max(0, row.offsetTop - sheet.clientHeight + row.offsetHeight * 2)
  })
</script>

<div class="sheet" bind:this={sheet}>
  <table>
    <caption class="visually-hidden">Planilla de la partida</caption>
    <thead><tr><th scope="col">N.º</th><th scope="col">Blancas</th><th scope="col">Negras</th></tr></thead>
    <tbody>
      {#each rows as row, i (i)}
        <tr>
          <th scope="row">{i + 1}</th>
          {#each row as cell, j (j)}
            <td>
              {#if cell}
                {#each cell.slips as slip, k (k)}<s aria-label="Fallo: {slip}">{slip}</s>{/each}
                {#if cell.entry}
                  {#if session.mode === 'ver'}
                    <button class={['san', { engine: !cell.entry.book, now: cell.ply === session.entries.length }]}
                      onclick={() => session.goTo(cell.ply)}>{cell.entry.san}</button>
                  {:else}
                    <span class={['san', { engine: !cell.entry.book && session.mode !== 'motor' }]}>{cell.entry.san}</span>
                  {/if}
                  {#if cell.entry.grade}<GradeBadge grade={cell.entry.grade} />{/if}
                  {#each marks.filter((m) => m.ply === cell.ply) as m (m.kind)}<small class="tag {m.kind}">{m.tag}</small>{/each}
                {/if}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .sheet { position: relative; overflow-y: auto; scrollbar-width: thin; }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  thead th { position: sticky; top: 0; z-index: 1; background: var(--raised); font-size: 0.85rem; font-weight: 600; text-align: left; padding: 0.35rem 0.6rem; }
  thead th:first-child { width: 3rem; }
  tbody th { font-weight: 500; font-size: 0.85rem; color: var(--soft); text-align: left; padding-left: 0.6rem; }
  tbody tr { height: 2.1rem; }
  tbody tr:nth-child(even) { background: rgb(0 0 0 / 0.14); }
  td { padding: 0 0.35rem; font-weight: 500; line-height: 1.4; }
  .san { display: inline-block; padding: 0 0.3rem; border: 0; border-radius: 0.3rem; background: none; animation: write 260ms var(--ease); }
  button.san { cursor: pointer; }
  button.san:hover { background: var(--raised); }
  .san.now { background: var(--gold); color: var(--on-gold); }
  .tag { margin-left: 0.2rem; padding: 0.1rem 0.35rem; border-radius: 0.3rem; font-size: 0.75rem; font-weight: 600; line-height: 1.2; vertical-align: 0.15em; }
  .tag.empieza { background: var(--text); color: var(--rail); }
  .tag.falla { background: var(--bad); color: var(--on-gold); }
  .tag.gana { background: var(--good); color: var(--rail); }
  .tag.fin { background: var(--raised); }
  .engine { color: var(--soft); }
  s { margin-right: 0.35rem; color: var(--bad); text-decoration-thickness: 2px; animation: write 260ms var(--ease); }
  /* La jugada aparece como si se escribiera de izquierda a derecha. */
  @keyframes write { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
</style>
