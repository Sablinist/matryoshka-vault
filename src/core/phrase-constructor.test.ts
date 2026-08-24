import { describe, expect, it } from 'vitest';

import {
  constructPhrase,
  TOTAL_PHRASE_COMBINATIONS,
} from './phrase-constructor';

describe('phrase constructor', () => {
  it('builds a sentence from all eight grammar-safe parts', () => {
    const phrase = constructPhrase(() => 0);

    expect(phrase.parts).toHaveLength(8);
    expect(phrase.text).toBe(
      'Иногда, забытый компас бережно переписывает запасной маршрут до первого кофе.',
    );
  });

  it('rerolls every part instead of returning unchanged words', () => {
    const first = constructPhrase(() => 0);
    const second = constructPhrase(() => 0, first);

    for (const part of second.parts) {
      const previousPart = first.parts.find((candidate) => candidate.id === part.id);
      expect(part.optionIndex).not.toBe(previousPart?.optionIndex);
    }
  });

  it('offers a large space of possible combinations', () => {
    expect(TOTAL_PHRASE_COMBINATIONS).toBe(199_065_600);
  });
});
