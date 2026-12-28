<script lang="ts">
  import { findGroup, groups } from '../data/repertoire'
  import { progress } from '../infra/progress.svelte'
  import Agility from './Agility.svelte'
  import Bot from './Bot.svelte'
  import Finder from './Finder.svelte'
  import GambitPage from './GambitPage.svelte'
  import Mates from './Mates.svelte'
  import MyGames from './MyGames.svelte'
  import Library from './Library.svelte'
  import Puzzles from './Puzzles.svelte'
  import Review from './Review.svelte'
  import Stats from './Stats.svelte'
  import { route } from './router.svelte'

  const page = $derived(route.parts[0])
  const group = $derived(page === 'g' ? findGroup(route.parts[1]) : undefined)
  const due = $derived(groups.flatMap((g) => g.lines).filter((l) => progress.due(l.moves)).length)
</script>

<header>
  <a class="brand" href="#/">Gambitero</a>
  <nav aria-label="Principal">
    <a href="#/" aria-current={!page || page === 'g' ? 'page' : undefined}>Gambitos</a>
    <a href="#/mates" aria-current={page === 'mates' ? 'page' : undefined}>Mates rápidos</a>
    <a href="#/partida" aria-current={page === 'partida' ? 'page' : undefined}>En partida</a>
    <a href="#/bot" aria-current={page === 'bot' ? 'page' : undefined}>Bot</a>
    <a href="#/repaso" aria-current={page === 'repaso' ? 'page' : undefined}>Repaso{#if due}<b>{due}</b>{/if}</a>
    <a href="#/ejercicios" aria-current={page === 'ejercicios' ? 'page' : undefined}>Ejercicios</a>
    <a href="#/agilidad" aria-current={page === 'agilidad' ? 'page' : undefined}>Agilidad</a>
    <a href="#/mis-partidas" aria-current={page === 'mis-partidas' ? 'page' : undefined}>Mis partidas</a>
    <a href="#/estadisticas" aria-current={page === 'estadisticas' ? 'page' : undefined}>Estadísticas</a>
  </nav>
</header>

<main>
  {#if group}
    {#key group.id}<GambitPage {group} />{/key}
  {:else if page === 'partida'}
    {#key route.parts}<Finder />{/key}
  {:else if page === 'mates'}
    {#key route.parts[1]}<Mates />{/key}
  {:else if page === 'bot'}
    <Bot />
  {:else if page === 'estadisticas'}
    <Stats />
  {:else if page === 'repaso'}
    <Review />
  {:else if page === 'mis-partidas'}
    <MyGames />
  {:else if page === 'agilidad'}
    <Agility />
  {:else if page === 'ejercicios'}
    <Puzzles />
  {:else}
    {#if page === 'g'}<p class="missing">Ese gambito no existe. Búscalo en la lista.</p>{/if}
    <Library />
  {/if}
</main>

<style>
  header { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 0.6rem clamp(1rem, 3vw, 2.5rem); background: var(--ink); color: var(--paper); }
  .brand { font-size: 1.35rem; font-weight: 700; letter-spacing: -0.03em; text-decoration: none; }
  nav { display: flex; flex-wrap: wrap; justify-content: end; gap: 0.25rem; }
  nav a { display: flex; align-items: center; gap: 0.4rem; min-height: 2.75rem; padding: 0 0.8rem; border-radius: 0.6rem; text-decoration: none; font-weight: 500; }
  nav a[aria-current] { background: var(--paper); color: var(--ink); }
  nav b { min-width: 1.4rem; padding: 0 0.35rem; border-radius: 1rem; background: var(--yellow); color: var(--ink); font-size: 0.85rem; text-align: center; }
  header :focus-visible { outline-color: var(--yellow); }
  main { max-width: 90rem; margin: 0 auto; padding: 1.25rem clamp(1rem, 3vw, 2.5rem) 4rem; }
  .missing { padding: 0.8rem 1rem; margin-bottom: 1rem; background: var(--pink); border-radius: 0.6rem; }
  @media (max-width: 560px) {
    header { flex-direction: column; gap: 0.25rem; }
    nav { gap: 0; flex-wrap: wrap; justify-content: center; }
    nav a { padding: 0 0.7rem; }
  }
</style>
