<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Session, type Mode } from '../app/session.svelte'
  import { coreOf, mainLines, nameAt, noteOf, offerOf, shortName, systems, titleOf, trapsOf, type Group, type Side, type Trap } from '../data/repertoire'
  import { formatScore, outlook } from '../domain/judge'
  import { buildTree } from '../domain/tree'
  import { progress } from '../infra/progress.svelte'
  import { usage } from '../infra/usage.svelte'
  import type { Mark } from './marks'
  import PickButton from './PickButton.svelte'
  import { route } from './router.svelte'
  import Table from './Table.svelte'

  const { group }: { group: Group } = $props()

  // La página se vuelve a montar al cambiar de grupo, así que estos valores son fijos.
  // svelte-ignore state_referenced_locally
  const g = group
  const note = systems.find((s) => s.id === g.id) ?? noteOf(g)
  const traps = trapsOf(g)
  const main = mainLines(g)
  const family = buildTree(main)
  /** null: todo el gambito; el rival rota las variantes. */
  type Choice = { kind: 'line' | 'trap'; at: number } | null
  const [, , open, nth] = route.parts
  let choice = $state<Choice>(open === 'trampas' && traps.length ? { kind: 'trap', at: 0 } : open === 'practicar' && g.lines[+nth] ? { kind: 'line', at: +nth } : null)
  let side = $state<Side>(g.side)
  let tab = $state<'line' | 'trap'>(open === 'trampas' && traps.length ? 'trap' : 'line')

  const picked = $derived(!choice ? undefined : choice.kind === 'trap' ? traps[choice.at] : g.lines[choice.at])
  const pickedName = $derived(!picked ? 'Todas las variantes' : choice!.kind === 'trap' ? picked.name : shortName(g.lines[choice!.at], g))

  const activeTrap = $derived(choice?.kind === 'trap' ? traps[choice.at] : undefined)
  const winnable = traps.some((t) => t.side === g.side)
  const outcome = (t: Trap) => t.side !== g.side ? 'Cuidado: aquí gana tu rival'
    : t.gain === 'ventaja' ? 'Ataque y ventaja'
    : t.gain === 'mate' || t.moves.endsWith('#') ? 'Das mate'
    : t.gain ? `Acabas ${t.gain} puntos de material arriba` : t.side === 'w' ? 'Ganan blancas' : 'Ganan negras'
  const unresolved = winnable
    ? 'Fin de la línea. La ganancia llega cuando el rival falla: mira «Cómo se gana».'
    : 'Fin de la línea. Sigue contra el motor para jugar el medio juego.'

  const COLORS = { w: 'blancas', b: 'negras' }
  function marksOf(moves: string[], trap?: Trap): Mark[] {
    const offer = g.gambit ? offerOf(g, moves.join(' ')) : undefined
    const marks: Mark[] = offer ? [{ ply: offer, kind: 'empieza', tag: 'empieza', title: 'Empieza el gambito' }] : []
    if (!trap) return [...marks, { ply: moves.length, kind: 'fin', tag: 'fin', title: 'Fin de la línea' }]
    const mate = trap.moves.endsWith('#')
    marks.push(
      { ply: trap.slip + 1, kind: 'falla', tag: 'falla', title: `Fallan las ${COLORS[trap.side === 'w' ? 'b' : 'w']}` },
      { ply: moves.length, kind: 'gana', tag: mate ? 'mate' : trap.gain === 'ventaja' ? 'ventaja' : 'gana', title: `${mate ? 'Mate de' : trap.gain === 'ventaja' ? 'Ventaja de' : 'Ganan'} las ${COLORS[trap.side]}` },
    )
    return marks.sort((a, b) => a.ply - b.ply)
  }
  function keyMoment(moves: string[]): string | undefined {
    const san = moves.at(-1)
    if (activeTrap && moves.length === activeTrap.slip + 1) return `Aquí está el fallo: ${san}. Ahora viene el castigo.`
    if (g.gambit && offerOf(g, moves.join(' ')) === moves.length) return `Aquí empieza el gambito, con ${san}.`
  }

  function options(mode: Mode) {
    const trap = choice?.kind === 'trap'
    const line = choice?.kind === 'line' ? g.lines[choice.at] : undefined
    const tree = trap
      ? buildTree([{ moves: traps[choice!.at].moves, book: 99 }])
      : line ? buildTree([line]) : family
    return {
      tree, family: trap ? undefined : choice && choice.at >= main.length ? buildTree(g.lines) : family, mode, side, note: keyMoment,
      ending: trap ? `${outcome(traps[choice!.at])}.` : unresolved,
      onfinish: (moves: string, clean: boolean) => { if (trap) usage.trap(g.id, clean); else progress.record(moves, clean) },
    }
  }

  const session = new Session(options(open === 'practicar' ? 'practicar' : 'ver'))
  onDestroy(() => session.dispose())
  /** Al ver un castigo se empieza en el fallo; hacia atrás queda cómo se llegó. */
  const showSlip = () => { if (activeTrap && session.mode === 'ver') session.goTo(activeTrap.slip + 1) }
  showSlip()
  const marks = $derived.by(() => {
    if (session.mode === 'motor') return []
    const all = marksOf(session.path, activeTrap)
    // Con el rival eligiendo al azar aún no se sabe dónde acaba la línea.
    return !choice && session.mode === 'practicar' ? all.filter((m) => m.ply <= session.entries.length) : all
  })

  function choose(next: Choice, mode: Mode = session.mode === 'motor' ? 'practicar' : session.mode) {
    choice = next
    side = next?.kind === 'trap' ? traps[next.at].side : g.side
    session.start(options(mode))
    showSlip()
  }
  function setMode(mode: Mode) {
    session.start(options(mode))
    showSlip()
  }
  function flip() {
    side = side === 'w' ? 'b' : 'w'
    session.start(options(session.mode === 'motor' ? 'practicar' : session.mode))
  }
  function another() {
    const others = main.map((_, i) => i).filter((i) => main.length === 1 || choice?.kind !== 'line' || i !== choice.at)
    const pending = others.filter((i) => !progress.learned(g.lines[i].moves))
    const pool = pending.length ? pending : others
    choose({ kind: 'line', at: pool[Math.floor(Math.random() * pool.length)] }, 'practicar')
  }
  const label = (san: string) => nameAt([...session.moves, san])
</script>

<div class="top">
  <div>
    <h1>{titleOf(g)}</h1>
    <p>{session.name ?? pickedName}</p>
  </div>
  {#if g.gambit || coreOf(g.id)}<div class="strip"><PickButton id={g.id} title={titleOf(g)} /><a class="btn" href="#/bot/{g.id}">Contra el bot</a></div>{/if}
  <div class="strip" role="group" aria-label="Modo">
    <button class="btn" aria-pressed={session.mode === 'ver'} onclick={() => setMode('ver')}>Ver</button>
    <button class="btn" aria-pressed={session.mode === 'practicar'} onclick={() => setMode('practicar')}>Practicar</button>
    <button class="btn" aria-pressed={session.mode === 'motor'} onclick={() => session.playOn()}>Seguir con el motor</button>
    <button class="btn" onclick={flip}>Jugar con {side === 'w' ? 'negras' : 'blancas'}</button>
  </div>
</div>

<div class="layout">
  <aside aria-label="Variantes">
    {#if traps.length}
      <div class="tabs" role="group" aria-label="Lista">
        <button aria-pressed={tab === 'line'} onclick={() => (tab = 'line')}>Variantes</button>
        <button aria-pressed={tab === 'trap'} onclick={() => (tab = 'trap')}>Cómo se gana</button>
      </div>
    {/if}
    <ul>
      {#if tab === 'trap'}
        {#each traps as trap, i (trap.moves)}
          <li><button aria-current={choice?.kind === 'trap' && choice.at === i} onclick={() => choose({ kind: 'trap', at: i })}>
            <span>{trap.name}</span><small>{outcome(trap)}</small>
          </button></li>
        {/each}
      {:else}
        <li><button aria-current={!choice} onclick={() => choose(null)}>
          <span>Todas las variantes</span><small>El rival elige al azar</small>
        </button></li>
        {#each g.lines as line, i (line.moves)}
          {#if i === g.core}<li class="rest">Más teoría, menos común</li>{/if}
          <li><button aria-current={choice?.kind === 'line' && choice.at === i} onclick={() => choose({ kind: 'line', at: i })}>
            <span>{shortName(line, g)}</span>
            <small>{progress.learned(line.moves) ? 'Aprendida' : progress.due(line.moves) ? 'Para repasar' : progress.cards[line.moves] ? 'En progreso' : 'Nueva'}</small>
          </button></li>
        {/each}
      {/if}
    </ul>
  </aside>

  <Table {session} {marks} title={titleOf(g)}>
    {#snippet done()}
      <button class="btn main" onclick={another}>Otra variante</button>
      {#if winnable && choice?.kind !== 'trap'}
        <button class="btn" onclick={() => { tab = 'trap'; choose({ kind: 'trap', at: 0 }, 'ver') }}>Cómo se gana</button>
      {/if}
      <button class="btn" onclick={() => session.playOn()}>Seguir contra el motor</button>
    {/snippet}
  </Table>
</div>

<div class="below">
  {#if note?.idea}
    <section><h2>La idea</h2><p>{note.idea}</p></section>
    <section><h2>El plan</h2><p>{note.plan}</p></section>
  {/if}
  {#if g.gambit}
    <section>
      <h2>Cuándo se gana</h2>
      <p>Un gambito no gana solo: das un peón a cambio de desarrollo y ataque. {winnable ? 'Si el rival falla, llega la ganancia: está en «Cómo se gana».' : 'No encontré un error típico del rival con castigo claro; practica el plan contra el motor.'}</p>
    </section>
  {/if}
  {#if g.score !== null}
    <section>
      <h2>Qué dice el motor</h2>
      <p>{outlook(g.score)} con {g.side === 'w' ? 'blancas' : 'negras'} tras {g.root}, si nadie falla ({formatScore(g.score)}). El número son peones: +1 es como ir un peón arriba; −0,2 no es perder, es casi igualdad.</p>
    </section>
  {/if}
  {#if session.mode === 'ver' && choice?.kind !== 'trap' && session.options.length}
    <section class="next">
      <h2>Hacia dónde puede ir desde aquí</h2>
      <ul>
        {#each session.options.slice(0, 12) as o (o.san)}
          <li><button class="btn" onclick={() => { if (choice) { const at = session.moves; choose(null, 'ver'); for (const san of at) session.move(san) } session.move(o.san) }}>
            <span class="san">{o.san}</span>
            <span>{o.book ? label(o.san) ?? 'Teoría' : 'Continuación del motor'}</span>
            <small>{o.leaves}</small>
          </button></li>
        {/each}
      </ul>
    </section>
  {/if}
</div>

<style>
  .top { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.7rem 2rem; margin-bottom: 1.1rem; }
  .top > * { min-width: 0; max-width: 100%; }
  .top p { color: var(--soft); }
  .layout { display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); gap: 1.25rem; align-items: start; }
  .layout :global(.board) { max-width: max(20rem, calc(100dvh - 17rem)); }
  aside { max-height: calc(100dvh - 9rem); overflow-y: auto; scrollbar-width: thin; }
  ul { list-style: none; margin: 0; padding: 0; }
  aside li button { display: grid; width: 100%; padding: 0.5rem 0.7rem; border: 0; border-radius: 0.4rem; background: none; text-align: left; line-height: 1.3; cursor: pointer; }
  aside li button:hover { background: var(--panel); }
  aside li button[aria-current='true'] { background: var(--selected); }
  aside li button:focus-visible { outline-offset: -3px; }
  small { font-size: 0.85rem; color: var(--soft); }
  .rest { padding: 1rem 0.7rem 0.35rem; font-weight: 600; }
  .tabs { display: grid; grid-template-columns: 1fr 1fr; position: sticky; top: 0; background: var(--bg); }
  .tabs button { min-height: 2.75rem; border: 0; border-bottom: 3px solid var(--line); background: none; font-weight: 600; cursor: pointer; }
  .tabs button[aria-pressed='true'] { border-color: var(--red); }
  .below { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(17rem, 100%), 1fr)); gap: 1.5rem 2.5rem; margin-top: 2rem; }
  .below h2 { font-size: 1.2rem; margin-bottom: 0.3rem; }
  .below p { max-width: 60ch; }
  .next { grid-column: 1 / -1; }
  .next ul { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.6rem; }
  .next .btn { gap: 0.6rem; font-weight: 500; text-align: left; }
  .san { font-size: 1.1rem; font-weight: 700; }
  @media (max-width: 1240px) {
    .layout { grid-template-columns: minmax(0, 1fr); }
    aside { order: 1; max-height: 24rem; }
  }
</style>
