<script lang="ts">
  import {
    type Brand,
    drawButton,
    type PadButton,
  } from '../../game/art/buttons.ts';
  import { context, Pen } from '../../game/engine/pix.ts';

  /* A button of the controller, as it looks in the game. */
  const { name, brand }: { name: PadButton; brand: Brand } = $props();
  let w = $state(11);
  function draw(canvas: HTMLCanvasElement, what: [PadButton, Brand]) {
    const update = ([key, on]: typeof what) => {
      // Letters are drawn by the browser, so it is worked out larger.
      canvas.width = 34 * 4;
      canvas.height = 11 * 4;
      const g = context(canvas);
      g.scale(4, 4);
      const pen = new Pen(g);
      pen.fine = 4;
      w = drawButton(pen, 0, 0, key, on);
    };
    update(what);
    return { update };
  }
</script>

<span style:--w={w}
  ><canvas aria-hidden="true" use:draw={[name, brand]}></canvas></span
>

<style>
  span {
    display: inline-block;
    width: calc(var(--px) * var(--w));
    height: calc(var(--px) * 11);
    overflow: hidden;
    vertical-align: middle;
  }
  canvas {
    display: block;
    width: calc(var(--px) * 34);
    max-width: none;
    height: calc(var(--px) * 11);
  }
</style>
