/* Paints the cave beside the game, so that nothing there has to wait for it. */
import font from '../../assets/fonts/dig-text.woff2?inline';
import type { Order } from './chunks.ts';
import { startPainter } from './painter.ts';

interface Scope {
  fonts: FontFaceSet;
  postMessage: (message: unknown, transfer: Transferable[]) => void;
  onmessage: ((event: MessageEvent<Order>) => void) | null;
}
const scope = self as unknown as Scope;

// Unlike timeouts, messages are not held back.
const { port1, port2 } = new MessageChannel();
let next: (() => void) | undefined;
port1.onmessage = () => next?.();

const order = startPainter(
  (delivery) => {
    const pictures: ImageBitmap[] = [];
    const send = Object.fromEntries(
      Object.entries(delivery).map(([name, value]) => {
        if (value instanceof OffscreenCanvas)
          value = value.transferToImageBitmap();
        if (value instanceof ImageBitmap) pictures.push(value);
        return [name, value];
      })
    );
    scope.postMessage(send, pictures);
  },
  (work) => {
    next = work;
    port2.postMessage(0);
  },
  8
);

// Some walls have words on them.
const letters = new FontFace('Dig Text', `url(${font})`);
const ready = letters.load().then((face) => scope.fonts.add(face));
scope.onmessage = ({ data }) => void ready.then(() => order(data));
