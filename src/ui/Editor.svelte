<script lang="ts">
  // Monta una partida ya empezada: coloca las piezas, di a quién le toca y a jugar.
  import { DEFAULT_POSITION } from 'chess.js'
  import type { Side } from '../data/repertoire'
  import { buildFen, put } from '../domain/setup'
  import Board from './Board.svelte'

  const { fen, side, ondone, oncancel }: { fen: string; side: Side; ondone: (fen: string) => void; oncancel: () => void } = $props()

  const ONLY_KINGS = '4k3/8/8/8/8/8/8/4K3'
  const PIECES = [['k', 'king', 'Rey', 'o'], ['q', 'queen', 'Dama', 'a'], ['r', 'rook', 'Torre', 'a'], ['b', 'bishop', 'Alfil', 'o'], ['n', 'knight', 'Caballo', 'o'], ['p', 'pawn', 'Peón', 'o']]
  const TOOLS = [
    ...PIECES.map(([letter, role, name, end]) => ({ letter: letter.toUpperCase(), cls: `white ${role}`, name: `${name} blanc${end}` })),
    ...PIECES.map(([letter, role, name, end]) => ({ letter, cls: `black ${role}`, name: `${name} negr${end}` })),
  ]

  // Se parte de lo que hay en el tablero; después manda lo que se edite aquí.
  // svelte-ignore state_referenced_locally
  let board = $state(fen.split(' ')[0])
  // svelte-ignore state_referenced_locally
  let turn = $state<Side>(side)
  /** Letra de la pieza que se está poniendo, 'borrar' o nada para arrastrar. */
  let tool = $state('')

  const result = $derived(buildFen(board, turn))
  const squares = $derived.by(() => {
    const letters = board.split('/').flatMap((row) => [...row.replace(/\d/g, (n) => ' '.repeat(+n))])
    const all = letters.map((letter, i) => ({
      square: 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8)),
      content: TOOLS.find((t) => t.letter === letter)?.name.toLowerCase() ?? 'vacía',
    }))
    return side === 'w' ? all : all.reverse()
  })
</script>

<div class="layout">
  <div class="board">
    <Board fen="{board} {turn}" {side} label="Tablero para poner la posición" onedit={(next) => (board = next)} />
    {#if tool}
      <div class="squares">
        {#each squares as s (s.square)}
          <button aria-label="{s.square}, {s.content}" onclick={() => (board = put(board, s.square, tool === 'borrar' ? undefined : tool))}></button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="panel">
    <h2>Pon la partida como va</h2>
    <p>Arrastra las piezas, o elige una y toca las casillas donde va. Para quitar una pieza, sácala del tablero o usa Borrar.</p>
    <div class="tools" role="group" aria-label="Pieza que vas a poner">
      {#each TOOLS as t (t.letter)}
        <button class="cg-wrap" aria-label={t.name} aria-pressed={tool === t.letter} onclick={() => (tool = tool === t.letter ? '' : t.letter)}><piece class={t.cls}></piece></button>
      {/each}
    </div>
    <div class="row">
      <button class="btn" aria-pressed={!tool} onclick={() => (tool = '')}>Mover</button>
      <button class="btn" aria-pressed={tool === 'borrar'} onclick={() => (tool = 'borrar')}>Borrar</button>
      <button class="btn" onclick={() => (board = ONLY_KINGS)}>Dejar solo los reyes</button>
      <button class="btn" onclick={() => (board = DEFAULT_POSITION.split(' ')[0])}>Posición inicial</button>
    </div>
    <div class="row" role="group" aria-label="A quién le toca">
      <span>Le toca a las</span>
      <button class="btn" aria-pressed={turn === 'w'} onclick={() => (turn = 'w')}>Blancas</button>
      <button class="btn" aria-pressed={turn === 'b'} onclick={() => (turn = 'b')}>Negras</button>
    </div>
    <p class="status" role="status">{'error' in result ? result.error : 'Lista. Si un rey y su torre siguen en su sitio, se cuenta con que pueden enrocar.'}</p>
    <div class="row">
      <button class="btn main" disabled={'error' in result} onclick={() => { if ('fen' in result) ondone(result.fen) }}>Ver las mejores jugadas</button>
      <button class="btn" onclick={oncancel}>Cancelar</button>
    </div>
  </div>
</div>

<style>
  .layout { display: grid; grid-template-columns: minmax(0, 32rem) minmax(0, 1fr); gap: 1.5rem clamp(1.5rem, 3vw, 3rem); align-items: start; }
  .board { position: relative; width: 100%; max-width: max(20rem, calc(100dvh - 13rem)); }
  .squares { position: absolute; inset: 0; z-index: 5; display: grid; grid-template: repeat(8, 1fr) / repeat(8, 1fr); }
  .squares button { min-width: 0; padding: 0; border: 0; background: none; cursor: pointer; }
  .squares button:focus-visible { outline-offset: -3px; }
  @media (hover: hover) { .squares button:hover { background: rgb(247 197 60 / 0.45); } }
  .panel { display: grid; gap: 1rem; max-width: 34rem; }
  .tools { display: grid; grid-template-columns: repeat(6, minmax(0, 3.6rem)); gap: 0.4rem; }
  .tools button { position: relative; width: auto; height: auto; padding: 0; aspect-ratio: 1; border: 2px solid transparent; border-radius: var(--radius); background: var(--sq-dark); cursor: pointer; }
  .tools button[aria-pressed='true'] { border-color: var(--text); background: var(--gold); }
  .tools piece { inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
  .status { min-height: 3rem; font-weight: 600; }
  @media (max-width: 860px) { .layout { grid-template-columns: minmax(0, 1fr); } }
</style>
