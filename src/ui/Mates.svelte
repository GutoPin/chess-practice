<script lang="ts">
  // Mates típicos de apertura: lista y, con uno elegido, su mesa de práctica.
  import { Chess } from 'chess.js'
  import { onDestroy } from 'svelte'
  import { Session, type Mode } from '../app/session.svelte'
  import { mates, mateUrl, type Trap } from '../data/repertoire'
  import { buildTree } from '../domain/tree'
  import type { Mark } from './marks'
  import MiniBoard from './MiniBoard.svelte'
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

  function finalBoard(t: Trap) {
    const game = new Chess()
    for (const san of t.moves.split(' ')) game.move(san)
    const last = game.history({ verbose: true }).at(-1)!
    return { fen: game.fen(), last: [last.from, last.to] }
  }
</script>

{#if session}
  <div class="top">
    <div>
      <a class="back" href="#/mates">Todos los mates</a>
      <h1>{mate.name}</h1>
      <p>{summary(mate)}</p>
    </div>
    <div class="modes" role="group" aria-label="Modo">
      <button class="btn" aria-pressed={session.mode === 'ver'} onclick={() => session.start(options('ver'))}>Ver</button>
      <button class="btn" aria-pressed={session.mode === 'practicar'} onclick={() => session.start(options('practicar'))}>Practicar</button>
    </div>
  </div>
  <Table {session} {marks} title={mate.name}>
    {#snippet done()}<a class="btn main" href={mateUrl(mates[(at + 1) % mates.length].name)}>Siguiente mate</a>{/snippet}
  </Table>
{:else}
  <h1>Mates rápidos</h1>
  <p class="intro">Mates típicos de la apertura, del más corto al más largo. Solo salen si el rival se equivoca.</p>
  <ul>
    {#each mates as t (t.name)}
      <li>
        <a href={mateUrl(t.name)}>
          <MiniBoard {...finalBoard(t)} side={t.side} />
          <h2>{t.name}</h2>
          <p>{summary(t)}</p>
        </a>
      </li>
    {/each}
  </ul>
{/if}

<style>
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .back { font-size: 0.95rem; }
  h1 { font-size: clamp(1.7rem, 3vw, 2.4rem); }
  p { color: var(--ink-soft); }
  .modes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .intro { margin: 0.3rem 0 1.4rem; }
  ul { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(10.5rem, 44%), 1fr)); gap: 1.8rem 1.25rem; }
  li a { display: block; text-decoration: none; border-radius: 0.35rem; }
  li a :global(.mini) { transition: transform 180ms var(--ease); }
  @media (hover: hover) { li a:hover :global(.mini) { transform: scale(1.03); } li a:hover h2 { text-decoration: underline; } }
  h2 { margin: 0.6rem 0 0.2rem; font-size: 1.05rem; letter-spacing: -0.01em; }
  li p { font-size: 0.9rem; }
</style>
