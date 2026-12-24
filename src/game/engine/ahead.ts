/*
 * What can be made before anybody sees it. Painting something for the first
 * time takes far longer than showing it again, so all of that is done bit by
 * bit while the browser has nothing else to do.
 */
import { makeOne } from './parts.ts';

interface Job {
  x: number;
  y: number;
  run: () => void;
}
/** In ms. A browser that cannot tell when it is idle gets the first. */
const [SHORT, LONG] = [3, 8];

export class Ahead {
  private readonly needs: Job[] = [];
  private readonly jobs: Job[] = [];
  private waiting = false;

  /** Something that belongs to one place, and does nothing for the look yet. */
  add(x: number, y: number, run: () => void) {
    this.jobs.push({ x, y, run });
  }

  /** Something that is missing there until it is done. */
  need(x: number, y: number, run: () => void) {
    this.needs.push({ x, y, run });
  }

  /** Asks for some time to go on. Call it as often as you like. */
  go(near: () => { x: number; y: number }) {
    if (this.waiting) return;
    this.waiting = true;
    const work = (idle?: IdleDeadline) => {
      this.waiting = false;
      const left = Math.min(LONG, idle?.timeRemaining() ?? SHORT);
      this.work(performance.now() + Math.max(SHORT, left), near());
    };
    if ('requestIdleCallback' in window)
      requestIdleCallback(work, { timeout: 100 });
    else setTimeout(work);
  }

  private work(until: number, at: { x: number; y: number }) {
    while (this.needs.length) {
      this.nearest(this.needs, at)?.run();
      if (performance.now() > until) return;
    }
    // Single pieces first: what is put together from them is quick then.
    while (makeOne()) if (performance.now() > until) return;
    this.nearest(this.jobs, at)?.run();
  }

  private nearest(jobs: Job[], at: { x: number; y: number }) {
    const far = (job: Job) => Math.hypot(job.x - at.x, job.y - at.y);
    let best = 0;
    for (let i = 1; i < jobs.length; i++)
      if (far(jobs[i]) < far(jobs[best])) best = i;
    return jobs.splice(best, 1)[0] as Job | undefined;
  }
}
