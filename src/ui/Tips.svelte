<script lang="ts">
  import tips from '../data/tips.json'
  import { THEMES } from '../domain/drill'
  import KnightMap from './KnightMap.svelte'
  import MiniBoard from './MiniBoard.svelte'

  const themeName = (id: string) => THEMES.find((t) => t.id === id)!.name.toLowerCase()
</script>

<h1>Consejos</h1>
<p class="intro">Reglas cortas para saber qué puedes hacer y qué no sin calcularlo todo. En cada jugada, mira en este orden: jaques, capturas y amenazas, las tuyas y las suyas.</p>

<section class="knight">
  <div class="text">
    <h2>Cuánto tarda el caballo</h2>
    <p>Toca una casilla para poner ahí tu rey. Cada número dice cuántos saltos necesita un caballo, desde esa casilla, para darte jaque. Cuenta con el tablero vacío.</p>
    <ul>
      <li><strong>Dos en diagonal es lo más seguro cerca de él.</strong> Con el rey en a1 y el caballo en c3 necesita 3 saltos para darte jaque, y 4 para llegar a a1.</li>
      <li><strong>Pegado a él por un lado, 2 saltos.</strong> En diagonal pegada solo necesita 1, salvo que uno de los dos esté en la esquina.</li>
      <li><strong>Mira el color.</strong> El caballo cambia de color en cada salto. Si tu rey está en el color contrario al suyo y no te está dando jaque, en el próximo salto no puede dártelo.</li>
    </ul>
  </div>
  <div class="board"><KnightMap /></div>
</section>

{#each tips as group (group.title)}
  <section>
    <h2>{group.title}</h2>
    <ul class="tips">
      {#each group.tips as t (t.title)}
        <li>
          <MiniBoard fen={t.fen} side="w" last={t.marks} />
          <div>
            <h3>{t.title}</h3>
            <p>{t.text}</p>
            <p><b class="do">Haz</b> {t.do}</p>
            <p><b class="avoid">Evita</b> {t.avoid}</p>
            {#if t.theme}<a href="#/ejercicios/{encodeURIComponent(t.theme)}">Practicar {themeName(t.theme)}</a>{/if}
          </div>
        </li>
      {/each}
    </ul>
  </section>
{/each}
<p class="more">Los del reloj y los premoves están en <a href="#/bullet">Para bullet</a>.</p>

<style>
  .intro { max-width: 65ch; margin: 0.4rem 0 1.6rem; font-size: 1.1rem; }
  section { margin-bottom: 2.5rem; }
  section > h2 { margin-bottom: 1rem; }
  h2 { font-size: 1.45rem; }
  .knight { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 30rem); gap: 1.5rem 3rem; align-items: start; }
  .board { container-type: inline-size; }
  .text { display: grid; gap: 1rem; max-width: 60ch; }
  .text ul { display: grid; gap: 0.8rem; margin: 0; padding-left: 1.2rem; }
  .tips { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(30rem, 100%), 1fr)); gap: 1rem; }
  .tips li { display: grid; grid-template-columns: 13rem minmax(0, 1fr); gap: 1.1rem; align-items: start; padding: 1rem; border-radius: var(--radius); background: var(--panel); }
  .tips li > div { display: grid; gap: 0.55rem; }
  h3 { font-size: 1.15rem; }
  b { display: inline-block; margin-right: 0.15rem; padding: 0.05rem 0.45rem; border-radius: 0.3rem; font-size: 0.85rem; }
  .do { background: var(--good-bg); color: var(--good); }
  .avoid { background: var(--bad-bg); color: #ffc79c; }
  .more { color: var(--soft); }
  @media (max-width: 900px) { .knight { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 560px) { .tips li { grid-template-columns: minmax(0, 1fr); } }
</style>
