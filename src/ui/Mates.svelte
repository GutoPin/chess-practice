<script lang="ts">
  // Mates típicos de apertura: lista y, con uno elegido, su mesa de práctica.
  import { onDestroy } from 'svelte'
  import { Session, type Mode } from '../app/session.svelte'
  import { boardAfter, mates, mateUrl, type Trap } from '../data/repertoire'
  import { buildTree } from '../domain/tree'
  import type { Mark } from './marks'
  import MiniBoard from './MiniBoard.svelte'
  import PickButton from './PickButton.svelte'
  import { route } from './router.svelte'
  import Table from './Table.svelte'

  const COLORS = { w: 'blancas', b: 'negras' }
  const summary = (t: Trap) => `Con ${COLORS[t.side]}, ${Math.ceil(t.moves.split(' ').length / 2)} jugadas`

  // La página se vuelve a montar al cambiar de mate, así que estos valores son fijos.
  const at = mates.findIndex((t) => t.name === route.parts[1])
  const mate = mates.at(at)!
  const moves = mate.moves.split(' ')
  const marks: Mark[] = [
    { ply: mate.slip + 1, kind: 'falla', tag: 'falla', title: `Fallan las ${COLORS[mate.side === 'w' ? 'b' : 'w']}` },
    { ply: moves.length, kind: 'gana', tag: 'mate', title: `Mate de las ${COLORS[mate.side]}` },
  ]

  const options = (mode: Mode) => ({
    tree: buildTree([{ moves: mate.moves, book: moves.length }]), side: mate.side, mode,
    intro: mode === 'practicar' ? `Juegas con ${COLORS[mate.side]}. Llega al mate de memoria: el rival va a fallar.` : undefined,
    ending: 'Das mate.',
    note: (played: string[]) => played.length === mate.slip + 1 ? `Aquí está el fallo: ${played.at(-1)}. Ahora viene el mate.` : undefined,
  })
  const session = at < 0 ? undefined : new Session(options('ver'))
  onDestroy(() => session?.dispose())
</script>

{#if session}
  <div class="top">
    <div>
      <h1>{mate.name}</h1>
      <p>{summary(mate)}</p>
    </div>
    <div class="strip" role="group" aria-label="Qué hacer con este mate">
      <button class="btn" aria-pressed={session.mode === 'ver'} onclick={() => session.start(options('ver'))}>Ver</button>
      <button class="btn" aria-pressed={session.mode === 'practicar'} onclick={() => session.start(options('practicar'))}>Practicar</button>
      <a class="btn" href="#/bot/{encodeURIComponent(mate.name)}">Contra el bot</a>
      <PickButton id={mate.name} title={mate.name} />
    </div>
  </div>
  <Table {session} {marks} title={mate.name}>
    {#snippet done()}<a class="btn main" href={mateUrl(mates[(at + 1) % mates.length].name)}>Siguiente mate</a>{/snippet}
  </Table>
{:else}
  <h1>Mates rápidos</h1>
  <p class="intro">Mates típicos de la apertura, del más corto al más largo. Solo salen si el rival se equivoca. Pulsa + para que te salgan contra el bot.</p>
  <ul class="cards">
    {#each mates as t (t.name)}
      <li>
        <a href={mateUrl(t.name)}>
          <MiniBoard {...boardAfter(t.moves)} side={t.side} />
          <h2>{t.name}</h2>
          <p>{summary(t)}</p>
        </a>
        <div class="pick"><PickButton id={t.name} title={t.name} compact /></div>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .top > * { min-width: 0; max-width: 100%; }
  .top p, .intro { color: var(--soft); }
  .intro { margin: 0.3rem 0 1.4rem; }
</style>
