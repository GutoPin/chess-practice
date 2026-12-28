<script lang="ts">
  import { findGroup, groups, systems } from '../data/repertoire'
  import { progress } from '../infra/progress.svelte'
  import Agility from './Agility.svelte'
  import Bot from './Bot.svelte'
  import Bullet from './Bullet.svelte'
  import Finder from './Finder.svelte'
  import GambitPage from './GambitPage.svelte'
  import Icon from './Icon.svelte'
  import Mates from './Mates.svelte'
  import MyGames from './MyGames.svelte'
  import Library from './Library.svelte'
  import Puzzles from './Puzzles.svelte'
  import Review from './Review.svelte'
  import Stats from './Stats.svelte'
  import Tips from './Tips.svelte'
  import Train from './Train.svelte'
  import { route } from './router.svelte'

  /** Cada sección abre su primera página; las demás salen como pestañas arriba. */
  const SECTIONS = [
    { name: 'Entrenar', icon: 'entrenar', pages: [['', 'Mis jugadas']] },
    { name: 'Jugar', icon: 'jugar', pages: [['bot', 'Contra el bot'], ['partida', 'En partida']] },
    { name: 'Aprender', icon: 'aprender', pages: [['gambitos', 'Gambitos'], ['mates', 'Mates rápidos'], ['bullet', 'Para bullet'], ['consejos', 'Consejos'], ['repaso', 'Repaso']] },
    { name: 'Ejercicios', icon: 'ejercicios', pages: [['ejercicios', 'Táctica y finales'], ['agilidad', 'Agilidad']] },
    { name: 'Progreso', icon: 'progreso', pages: [['mis-partidas', 'Mis partidas'], ['estadisticas', 'Estadísticas']] },
  ] as const

  const page = $derived(route.parts[0])
  const group = $derived(page === 'g' ? findGroup(route.parts[1]) : undefined)
  const due = $derived(groups.flatMap((g) => g.lines).filter((l) => progress.due(l.moves)).length)
  const tab = $derived(page !== 'g' ? page : systems.some((s) => s === group) ? 'bullet' : 'gambitos')
  let tabs = $state<HTMLElement>()
  $effect(() => {
    void tab
    // En el móvil no caben todas: la abierta tiene que verse.
    tabs?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
  })
  const section = $derived(SECTIONS.find((s) => s.pages.some(([path]) => path === tab)) ?? SECTIONS[0])
</script>

<nav class="rail" aria-label="Principal">
  <a class="brand" href="#/" aria-label="Gambitero, inicio">
    <svg viewBox="0 0 32 32" aria-hidden="true"><path fill-rule="evenodd" d="M8.5 28v-3h16v3zM10.5 23.5c0-4.200 5-5.5 5.600-9.5l-4.300 2.300c-.9.5-1.200 1.900-2.700 1.900-1.700 0-3-1.5-2.700-3.200.4-2.200 3-3.600 3.800-5.700.5-1.5 1.200-2.600 2.600-3.400L12.5 3l4 2.5c5.600.6 8.800 5.300 8.600 11-.1 2.700-1.100 4.600-1.100 7zM13 8.900a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z" /></svg>
  </a>
  {#each SECTIONS as s (s.name)}
    <a href="#/{s.pages[0][0]}" aria-current={s === section ? 'true' : undefined}><Icon name={s.icon} />{s.name}</a>
  {/each}
</nav>

<main>
  {#if section.pages.length > 1}
    <nav class="tabs" aria-label={section.name} bind:this={tabs}>
      {#each section.pages as [path, name] (path)}
        <a href="#/{path}" aria-current={path === tab ? 'page' : undefined}>{name}{#if path === 'repaso' && due}<b>{due}</b>{/if}</a>
      {/each}
    </nav>
  {/if}
  {#if group}
    {#key group.id}<GambitPage {group} />{/key}
  {:else if page === 'partida'}
    {#key route.parts}<Finder />{/key}
  {:else if page === 'mates'}
    {#key route.parts[1]}<Mates />{/key}
  {:else if page === 'bot'}
    {#key route.parts[1]}<Bot />{/key}
  {:else if page === 'bullet'}
    <Bullet />
  {:else if page === 'consejos'}
    <Tips />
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
  {:else if page === 'gambitos' || page === 'g'}
    {#if page === 'g'}<p class="missing">Ese gambito no existe. Búscalo en la lista.</p>{/if}
    <Library />
  {:else}
    <Train {due} />
  {/if}
</main>

<style>
  :global(#app) { display: grid; grid-template-columns: 6rem minmax(0, 1fr); }
  .rail { position: sticky; top: 0; z-index: 20; display: flex; flex-direction: column; gap: 0.25rem; height: 100dvh; padding: 0.75rem 0.5rem; background: var(--rail); overflow-y: auto; scrollbar-width: none; }
  .rail a { display: grid; justify-items: center; gap: 0.25rem; padding: 0.7rem 0.25rem 0.6rem; border-radius: var(--radius); color: var(--soft); font-size: 0.82rem; font-weight: 500; text-decoration: none; transition: background 140ms, color 140ms; }
  .rail a :global(svg) { font-size: 1.1rem; }
  .rail a:hover { background: var(--panel); color: var(--text); }
  .rail a[aria-current] { background: var(--panel); color: var(--text); }
  .rail a[aria-current] :global(svg) { color: var(--red-light); }
  .rail .brand { padding: 0.2rem; margin-bottom: 0.4rem; }
  .rail .brand:hover { background: none; }
  .brand svg { width: 3rem; height: 3rem; padding: 0.3rem; border-radius: var(--radius); background: var(--red); fill: #fff; }
  main { width: 100%; max-width: 92rem; margin: 0 auto; padding: 1.25rem clamp(1rem, 2.5vw, 2.25rem) 4rem; }
  .tabs { display: flex; gap: 1.5rem; margin-bottom: 1.25rem; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
  .tabs a { display: flex; align-items: center; gap: 0.4rem; min-height: 2.75rem; margin-bottom: -1px; border-bottom: 3px solid transparent; color: var(--soft); font-weight: 500; white-space: nowrap; text-decoration: none; }
  .tabs a:hover { color: var(--text); }
  .tabs a[aria-current] { border-color: var(--red); color: var(--text); }
  .tabs a:focus-visible { outline-offset: -3px; }
  .tabs b { min-width: 1.4rem; padding: 0 0.35rem; border-radius: 1rem; background: var(--gold); color: var(--on-gold); font-size: 0.85rem; text-align: center; }
  .missing { padding: 0.8rem 1rem; margin-bottom: 1rem; background: var(--bad-bg); border-radius: var(--radius); }
  @media (max-width: 860px) {
    :global(#app) { grid-template-columns: minmax(0, 1fr); }
    main { padding-top: 0.75rem; padding-bottom: 6.5rem; }
    .rail { position: fixed; inset: auto 0 0; flex-direction: row; justify-content: space-around; height: auto; padding: 0.3rem 0.25rem calc(0.3rem + env(safe-area-inset-bottom)); box-shadow: 0 -6px 18px rgb(0 0 0 / 0.35); }
    .rail .brand { display: none; }
    .rail a { flex: 1; padding: 0.4rem 0; font-size: 0.75rem; }
  }
</style>
