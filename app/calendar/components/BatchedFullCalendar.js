import FullCalendar from "@fullcalendar/react";

/**
 * FullCalendar 6 resizes the whole grid once for every event card it first mounts, and each
 * resize measures every card: a month of 1,500 lessons took 2.5 million measurements and
 * froze the page for 6 seconds. All those calls come in one go, after every card is already
 * in the page, so do the first and one more on the next frame.
 */
export default class BatchedFullCalendar extends FullCalendar {
  doResize() {
    if (this.resizedThisTick) {
      this.resizeAgain = true;
      return;
    }
    this.resizedThisTick = true;
    queueMicrotask(() => {
      this.resizedThisTick = false;
      if (this.resizeAgain) this.requestResize();
      this.resizeAgain = false;
    });
    super.doResize();
  }
}
