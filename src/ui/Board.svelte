<script lang="ts">
  import { Chessground } from 'chessground'
  import type { Api } from 'chessground/api'
  import type { Key } from 'chessground/types'
  import { onMount, untrack } from 'svelte'
  import type { MoveInput } from '../app/session.svelte'
  import type { Side } from '../data/repertoire'
  import type { Grade } from '../domain/grade'
  import GradeBadge from './GradeBadge.svelte'
  import { reducedMotion } from './motion'

  interface Props {
    fen: string
    side: Side
    lastMove?: [string, string]
    revision?: number
    movable?: Side
    /** Deja preparar tu jugada mientras piensa el rival. */
    premove?: boolean
    dests?: Map<string, string[]>
    check?: boolean
    arrow?: [string, string]
    flash?: { square: string; ok: boolean; n: number }
    /** Símbolo de una jugada, en la esquina de su casilla. */
    badge?: { square: string; grade: Grade }
    label: string
    onmove?: (move: MoveInput) => void
    /** Edición libre: cualquier pieza a cualquier casilla, o fuera para quitarla. Fijo desde que se monta. */
    onedit?: (board: string) => void
  }
  const { fen, side, lastMove, revision = 0, movable, premove = false, dests, check = false, arrow, flash, badge, label, onmove, onedit }: Props = $props()

  let host: HTMLDivElement
  let frame: HTMLDivElement
  let api = $state.raw<Api>()
  let promoting = $state<MoveInput>()

  const color = (s: Side) => (s === 'w' ? 'white' : 'black')
  const PROMOTIONS = [['q', 'queen', 'Dama'], ['r', 'rook', 'Torre'], ['b', 'bishop', 'Alfil'], ['n', 'knight', 'Caballo']]

  function moved(from: string, to: string, meta?: { premove: boolean }) {
    const promotes = api!.state.pieces.get(to as Key)?.role === 'pawn' && /[18]$/.test(to)
    // Un premove no puede pararse a preguntar: corona dama.
    if (promotes && !meta?.premove) promoting = { from, to }
    else onmove?.({ from, to, promotion: promotes ? 'q' : undefined })
  }

  function promote(promotion: string) {
    const move = promoting!
    promoting = undefined
    onmove?.({ ...move, promotion })
  }

  onMount(() => {
    api = Chessground(host, {
      animation: { enabled: !reducedMotion(), duration: 220 },
      movable: { free: !!onedit, showDests: true },
      autoCastle: !onedit,
      draggable: { deleteOnDropOff: !!onedit },
      events: { change: () => onedit?.(api!.getFen()) },
      drawable: { enabled: false },
      highlight: { lastMove: true, check: true },
    })
    return () => api?.destroy()
  })

  $effect(() => {
    void revision
    promoting = undefined
    api?.set({
      fen,
      orientation: color(side),
      turnColor: fen.split(' ')[1] === 'b' ? 'black' : 'white',
      lastMove: lastMove as Key[] | undefined,
      check,
      viewOnly: !onmove && !onedit,
      premovable: { enabled: premove },
      movable: {
        color: onedit ? 'both' : movable ? color(movable) : premove ? color(side) : undefined,
        dests: (movable ? dests : undefined) as Map<Key, Key[]> | undefined,
        events: { after: onedit ? undefined : moved },
      },
    })
    if (premove && movable) untrack(() => api?.playPremove())
    else if (!premove) api?.cancelPremove()
  })

  $effect(() => {
    api?.setAutoShapes(arrow ? [{ orig: arrow[0] as Key, dest: arrow[1] as Key, brush: 'green' }] : [])
  })

  $effect(() => {
    if (!flash || flash.ok || reducedMotion()) return
    frame.animate(
      { transform: ['none', 'translateX(-9px)', 'translateX(7px)', 'translateX(-4px)', 'none'] },
      { duration: 280, easing: 'ease-out' },
    )
  })

  /** Columna y fila en pantalla, desde arriba a la izquierda. */
  function cell(square: string) {
    const [x, y] = [square.charCodeAt(0) - 97, 8 - +square[1]]
    return side === 'w' ? [x, y] : [7 - x, 7 - y]
  }
  const position = (square: string) => `left:${cell(square)[0] * 12.5}%;top:${cell(square)[1] * 12.5}%`
</script>

<div class="frame" bind:this={frame} role="group" aria-label={label}>
  <div class="host" bind:this={host}></div>
  {#if flash}
    {#key flash.n}
      <span class={['flash', { bad: !flash.ok }]} style={position(flash.square)}></span>
    {/key}
  {/if}
  {#if badge}
    {#key badge.square + badge.grade + fen}
      <!-- En el borde del tablero el símbolo se mete hacia dentro para no salirse. El comentario ya lo dice en palabras. -->
      <span class={['badge', { right: cell(badge.square)[0] === 7, top: !cell(badge.square)[1] }]} style={position(badge.square)}><GradeBadge grade={badge.grade} decorative /></span>
    {/key}
  {/if}
  {#if promoting}
    <div class="promotion cg-wrap" role="group" aria-label="Elige la pieza de promoción">
      {#each PROMOTIONS as [letter, role, name] (letter)}
        <button aria-label={name} onclick={() => promote(letter)}>
          <piece class="{color(fen.split(' ')[1] as Side)} {role}"></piece>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .frame { position: relative; width: 100%; aspect-ratio: 1; }
  .host { width: 100%; height: 100%; }
  .flash {
    position: absolute; width: 12.5%; height: 12.5%; pointer-events: none; z-index: 5;
    border: 4px solid var(--good); border-radius: 50%;
    animation: ring 520ms var(--ease) both;
  }
  .flash.bad { border-color: var(--bad); }
  .badge { position: absolute; width: 12.5%; height: 12.5%; pointer-events: none; z-index: 6; }
  .badge :global(svg) {
    position: absolute; top: -18%; right: -18%; width: 46%; height: 46%;
    box-shadow: 0 0 0 1.5px #fff, 0 2px 5px rgb(0 0 0 / 0.45); animation: pop 240ms var(--ease) both;
  }
  .badge.right :global(svg) { right: 3%; }
  .badge.top :global(svg) { top: 3%; }
  @keyframes pop { from { transform: scale(0.3); opacity: 0; } }
  @keyframes ring {
    from { transform: scale(0.4); opacity: 1; }
    to { transform: scale(1.7); opacity: 0; }
  }
  .promotion {
    position: absolute; inset: 37.5% 12.5% auto; height: 25%; z-index: 10;
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; padding: 0.5rem;
    background: var(--rail); border-radius: var(--radius); box-shadow: 0 8px 24px rgb(0 0 0 / 0.45);
  }
  .promotion button { position: relative; border: 0; border-radius: 0.4rem; background: var(--sq-light); cursor: pointer; }
  .promotion button:hover { background: var(--gold); }
  .promotion piece { width: 100%; height: 100%; inset: 0; background-size: contain; background-position: center; background-repeat: no-repeat; pointer-events: none; }
</style>
