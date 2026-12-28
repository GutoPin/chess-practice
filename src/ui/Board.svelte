<script lang="ts">
  import { Chessground } from 'chessground'
  import type { Api } from 'chessground/api'
  import type { Key } from 'chessground/types'
  import { onMount } from 'svelte'
  import type { MoveInput } from '../app/session.svelte'
  import type { Side } from '../data/repertoire'
  import { reducedMotion } from './motion'

  interface Props {
    fen: string
    side: Side
    lastMove?: [string, string]
    revision?: number
    movable?: Side
    dests?: Map<string, string[]>
    check?: boolean
    arrow?: [string, string]
    flash?: { square: string; ok: boolean; n: number }
    label: string
    onmove?: (move: MoveInput) => void
    /** Edición libre: cualquier pieza a cualquier casilla, o fuera para quitarla. Fijo desde que se monta. */
    onedit?: (board: string) => void
  }
  const { fen, side, lastMove, revision = 0, movable, dests, check = false, arrow, flash, label, onmove, onedit }: Props = $props()

  let host: HTMLDivElement
  let frame: HTMLDivElement
  let api = $state.raw<Api>()
  let promoting = $state<MoveInput>()

  const color = (s: Side) => (s === 'w' ? 'white' : 'black')
  const PROMOTIONS = [['q', 'queen', 'Dama'], ['r', 'rook', 'Torre'], ['b', 'bishop', 'Alfil'], ['n', 'knight', 'Caballo']]

  function moved(from: string, to: string) {
    const pawn = api!.state.pieces.get(to as Key)?.role === 'pawn'
    if (pawn && /[18]$/.test(to)) promoting = { from, to }
    else onmove?.({ from, to })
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
      premovable: { enabled: false },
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
      movable: {
        color: onedit ? 'both' : movable && color(movable),
        dests: (movable ? dests : undefined) as Map<Key, Key[]> | undefined,
        events: { after: onedit ? undefined : moved },
      },
    })
  })

  $effect(() => {
    api?.setAutoShapes(arrow ? [{ orig: arrow[0] as Key, dest: arrow[1] as Key, brush: 'blue' }] : [])
  })

  $effect(() => {
    if (!flash || flash.ok || reducedMotion()) return
    frame.animate(
      { transform: ['none', 'translateX(-9px)', 'translateX(7px)', 'translateX(-4px)', 'none'] },
      { duration: 280, easing: 'ease-out' },
    )
  })

  function position(square: string) {
    const x = square.charCodeAt(0) - 97
    const y = 8 - +square[1]
    return `left:${(side === 'w' ? x : 7 - x) * 12.5}%;top:${(side === 'w' ? y : 7 - y) * 12.5}%`
  }
</script>

<div class="frame" bind:this={frame} role="group" aria-label={label}>
  <div class="host" bind:this={host}></div>
  {#if flash}
    {#key flash.n}
      <span class={['flash', { bad: !flash.ok }]} style={position(flash.square)}></span>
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
  @keyframes ring {
    from { transform: scale(0.4); opacity: 1; }
    to { transform: scale(1.7); opacity: 0; }
  }
  .promotion {
    position: absolute; inset: 37.5% 12.5% auto; height: 25%; z-index: 10;
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.5rem; padding: 0.5rem;
    background: var(--ink); border-radius: 0.6rem;
  }
  .promotion button { position: relative; border: 0; border-radius: 0.4rem; background: var(--desk); cursor: pointer; }
  .promotion button:hover { background: var(--yellow); }
  .promotion piece { width: 100%; height: 100%; inset: 0; background-size: contain; background-position: center; background-repeat: no-repeat; pointer-events: none; }
</style>
