/* The log book: he takes it out, and the page opens it. */
import { BOOK, type Book } from '../cast/actors.ts';
import { still } from '../world/measures.ts';
import { System } from './system.ts';

export class Logbook extends System {
  /** The log book in his hands, and how far it is open, in ticks. */
  book?: { id: string; t: number; way: number };

  /** Takes out the log book, which then opens on the page, at an entry. */
  read(id = '') {
    if (this.trips.waiting) return this.events.log(id);
    if (this.voyage.riding) return this.events.log(id);
    if (
      this.book ||
      this.trips.jump ||
      this.arcade.play ||
      this.me.dead ||
      this.stall.market
    )
      return;
    const { me } = this;
    if (this.calm || me.climbing || me.air > 3) return this.events.log(id);
    this.controls.releaseAll();
    this.camera.tour = undefined;
    me.vx = me.vy = 0;
    Object.assign(me, still);
    this.book = { id, t: 0, way: 1 };
    this.sound.swing();
  }

  /** The page's book was closed: he closes his, and puts it away. */
  shut() {
    if (this.book) Object.assign(this.book, { t: BOOK + 4, way: -1.5 });
  }

  stepBook(book: Book) {
    const { me } = this;
    me.vx = me.vy = 0;
    if (me.swing > 0) me.swing--;
    if (book.way > 0 && book.t >= BOOK) return;
    book.t += book.way;
    if (book.way > 0 && book.t >= BOOK) this.events.log(book.id);
    else if (book.t <= 0) this.book = undefined;
  }

  /** Where the book is on the picture, in shares of it. */
  get bookAt() {
    const { me } = this;
    const { cam } = this.camera;
    if (!this.book) return;
    return {
      x: (me.x + me.facing * 9 - cam.x) / this.w,
      y: (me.y - 13 - cam.y) / this.h,
    };
  }

  lead() {
    const { book } = this;
    if (book) this.stepBook(book);
    return !!book;
  }
}
