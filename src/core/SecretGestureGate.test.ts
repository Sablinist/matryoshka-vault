import { describe, expect, it } from 'vitest';

import { SecretGestureGate } from './SecretGestureGate';

describe('SecretGestureGate', () => {
  it('accepts three quick taps followed by a long press', () => {
    const gate = new SecretGestureGate();
    gate.registerTitleTap(1_000);
    gate.registerTitleTap(1_350);
    gate.registerTitleTap(1_700);
    expect(gate.consumeMainButtonLongPress(3_000)).toBe(true);
  });

  it('rejects taps outside the quick-tap window', () => {
    const gate = new SecretGestureGate();
    gate.registerTitleTap(1_000);
    gate.registerTitleTap(2_500);
    gate.registerTitleTap(4_000);
    expect(gate.consumeMainButtonLongPress(4_100)).toBe(false);
  });

  it('expires and consumes its armed state', () => {
    const gate = new SecretGestureGate();
    gate.registerTitleTap(1_000);
    gate.registerTitleTap(1_100);
    gate.registerTitleTap(1_200);
    expect(gate.consumeMainButtonLongPress(6_201)).toBe(false);

    gate.registerTitleTap(7_000);
    gate.registerTitleTap(7_100);
    gate.registerTitleTap(7_200);
    expect(gate.consumeMainButtonLongPress(8_000)).toBe(true);
    expect(gate.consumeMainButtonLongPress(8_001)).toBe(false);
  });
});
