<script lang="ts">
  import { Chess } from 'chess.js'
  import { onDestroy } from 'svelte'
  import { Session } from '../app/session.svelte'
  import { groups, titleOf, type Side } from '../data/repertoire'
  import { inTheme, motifsOf, THEMES, type Puzzle } from '../domain/drill'
  import { buildTree } from '../domain/tree'
  import { route } from './router.svelte'
  import Table from './Table.svelte'

  const LEVELS = { facil: [0, 1200], medio: [1200, 1800], dificil: [1800, 4000] }

  // Las etiquetas de Lichess son el nombre de la apertura sin signos y con guiones bajos.
  const tag = (name: string) => name.replace(/[:,'’.]/g, '').replace(/\s+/g, '_')

  let puzzles = $state.raw<Puzzle[]>([])
  let failed = $state(false)
  let level = $state<keyof typeof LEVELS>('facil')
  let opening = $state('')
  let theme = $state(THEMES.find((t) => t.id === route.parts[1])?.id ?? '')
  let current = $state.raw<Puzzle>()
  let session = $state.raw<Session>()
  let streak = $state(0)

  const openings = $derived(groups
    .filter((g) => g.gambit && puzzles.some((p) => p[5].startsWith(tag(g.name))))
    .toSorted((a, b) => titleOf(a).localeCompare(titleOf(b))))
  const pool = $derived(puzzles.filter((p) =>
    p[3] >= LEVELS[level][0] && p[3] < LEVELS[level][1] && p[5].startsWith(opening) && (!theme || inTheme(p, theme))))
  const idea = $derived(THEMES.find((t) => t.id === theme)?.idea)

  function next() {
    session?.dispose()
    const options = pool.length > 1 ? pool.filter((p) => p !== current) : pool
    current = options[Math.floor(Math.random() * options.length)]
    if (!current) return void (session = undefined)
    const game = new Chess(current[1])
    const [first, ...solution] = current[2].split(' ')
    game.move(first)
    const fen = game.fen()
    const motifs = motifsOf(current)
    const moves = solution.map((uci) => game.move(uci).san).join(' ')
    session = new Session({
      tree: buildTree([{ moves, book: 99 }]), side: fen.split(' ')[1] as Side, mode: 'practicar', fen, puzzle: true,
      ending: motifs.length ? `Temas: ${motifs.join(', ')}.` : undefined,
      onfinish: (_, clean) => (streak = clean ? streak + 1 : 0),
    })
  }

  function chooseTheme() {
    // Los finales de oposición no salen de ningún gambito.
    if (theme === 'oposición') opening = ''
    next()
  }

  Promise.all([import('../data/puzzles.json'), import('../data/opposition.json')]).then((files) => {
    puzzles = files.flatMap((m) => m.default as unknown as Puzzle[])
    next()
  }, () => (failed = true))
  onDestroy(() => session?.dispose())
</script>

<div class="head">
  <div>
    <h1>Ejercicios</h1>
    <p>Posiciones de partidas reales: gambitos y finales de peones. Racha: <strong>{streak}</strong></p>
  </div>
  <div class="filters">
    <select class="field" bind:value={theme} onchange={chooseTheme} aria-label="Tema">
      <option value="">Todos los temas</option>
      {#each THEMES as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
    </select>
    <select class="field" bind:value={level} onchange={next} aria-label="Dificultad">
      <option value="facil">Fácil</option><option value="medio">Medio</option><option value="dificil">Difícil</option>
    </select>
    <select class="field" bind:value={opening} onchange={next} disabled={theme === 'oposición'} aria-label="Gambito">
      <option value="">Todos los gambitos</option>
      {#each openings as g (g.id)}<option value={tag(g.name)}>{titleOf(g)}</option>{/each}
    </select>
  </div>
</div>

{#if idea}<p class="idea">{idea}</p>{/if}
{#if failed}
  <p>No se pudieron cargar los ejercicios. Recarga la página.</p>
{:else if session && current}
  {#key session}
    <Table {session} title="Ejercicio">
      {#snippet done()}<button class="btn main" onclick={next}>Siguiente ejercicio</button>{/snippet}
    </Table>
  {/key}
  <p class="source">Dificultad {current[3]}. {current[5] ? current[5].replaceAll('_', ' ') : 'Final de peones'}. <a href="https://lichess.org/training/{current[0]}" target="_blank" rel="noreferrer">Ver en Lichess</a></p>
{:else if puzzles.length}
  <p>No hay ejercicios con esa combinación. Cambia el tema, la dificultad o el gambito.</p>
{:else}
  <p>Cargando ejercicios…</p>
{/if}

<style>
  .head { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 0.8rem 2rem; margin-bottom: 1.1rem; }
  .filters { display: flex; flex-wrap: wrap; gap: 0.5rem; min-width: 0; }
  .filters select { max-width: 100%; }
  .idea { max-width: 70ch; margin-bottom: 1.1rem; font-weight: 500; }
  .source { margin-top: 1rem; color: var(--soft); }
</style>
