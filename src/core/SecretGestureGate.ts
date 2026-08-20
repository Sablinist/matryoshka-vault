export interface SecretGestureOptions {
  tapWindowMs: number;
  armedDurationMs: number;
  requiredTaps: number;
}

const DEFAULT_OPTIONS: SecretGestureOptions = {
  tapWindowMs: 1_200,
  armedDurationMs: 5_000,
  requiredTaps: 3,
};

export class SecretGestureGate {
  private tapTimes: number[] = [];
  private armedUntil = 0;

  constructor(private readonly options: SecretGestureOptions = DEFAULT_OPTIONS) {}

  registerTitleTap(now = Date.now()): void {
    this.tapTimes = [...this.tapTimes.filter((time) => now - time <= this.options.tapWindowMs), now];
    if (this.tapTimes.length >= this.options.requiredTaps) {
      this.armedUntil = now + this.options.armedDurationMs;
      this.tapTimes = [];
    }
  }

  consumeMainButtonLongPress(now = Date.now()): boolean {
    if (now > this.armedUntil || this.armedUntil === 0) return false;
    this.armedUntil = 0;
    this.tapTimes = [];
    return true;
  }

  reset(): void {
    this.tapTimes = [];
    this.armedUntil = 0;
  }
}
