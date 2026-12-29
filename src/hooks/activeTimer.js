// Counts "active" seconds: time while the page is visible. Pure logic, no React, so it can be unit tested.
//
// Call update(now, visible) on every tick and on every visibility change. The interval since the previous call
// counts only if the page was visible during it. A long gap (a sleeping laptop, a frozen tab) counts at most
// maxGapSeconds, so the timer never overstates reading time.
export class ActiveTimer {
  constructor({ maxGapSeconds = 60 } = {}) {
    this.maxGapSeconds = maxGapSeconds;
    this.total = 0;
    this.last = null;
    this.visible = false;
  }

  start(now, visible) {
    this.last = now;
    this.visible = visible;
  }

  update(now, visible) {
    if (this.last !== null && this.visible) {
      const gap = Math.max(0, (now - this.last) / 1000);
      this.total += Math.min(gap, this.maxGapSeconds);
    }
    this.last = now;
    this.visible = visible;
  }

  get seconds() {
    return Math.floor(this.total);
  }
}
