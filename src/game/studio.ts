/*
 * Where the cave is painted: in a worker, or on the page where that is not
 * possible. It is started before the game itself is loaded.
 */
import type { Delivery, Order } from './chunks.ts';

type Send = (order: Order) => void;
let send: Send | undefined;
const waiting: Order[] = [];
let receive: (delivery: Delivery) => void = () => {};

async function onPage() {
  const { startPainter } = await import('./painter.ts');
  const order = startPainter(
    (delivery) => receive(delivery),
    (work) => setTimeout(work),
    5
  );
  send = order;
  for (const old of waiting) order(old);
}

export function openStudio() {
  if (send) return;
  send = (order) => waiting.push(order);
  try {
    // Older browsers have no canvas in a worker.
    new OffscreenCanvas(1, 1).getContext('2d')!.fillRect(0, 0, 1, 1);
    const worker = new Worker(new URL('./painter-worker.ts', import.meta.url), {
      type: 'module',
    });
    send = (order) => {
      // Until it has answered, it might still turn out not to work.
      if (!answered) waiting.push(order);
      worker.postMessage(order);
    };
    let answered = false;
    worker.onmessage = ({ data }: MessageEvent<Delivery>) => {
      answered = true;
      waiting.length = 0;
      receive(data);
    };
    worker.onerror = () => {
      if (answered) return;
      worker.terminate();
      send = (order) => waiting.push(order);
      void onPage();
    };
  } catch {
    void onPage();
  }
}

/** All pictures go to whoever asked last. */
export function commission(to: typeof receive): Send {
  openStudio();
  receive = to;
  return (order) => send!(order);
}
