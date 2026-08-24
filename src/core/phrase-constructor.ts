export type PhrasePartId =
  | 'lead'
  | 'subjectAdjective'
  | 'subject'
  | 'manner'
  | 'verb'
  | 'objectAdjective'
  | 'object'
  | 'tail';

type PhrasePartDefinition = {
  id: PhrasePartId;
  label: string;
  options: readonly string[];
};

export type PhrasePart = {
  id: PhrasePartId;
  label: string;
  value: string;
  optionIndex: number;
};

export type ConstructedPhrase = {
  text: string;
  parts: PhrasePart[];
};

/*
 * The independent pools intentionally share one grammar contract:
 * - subject adjective + noun: masculine, singular, nominative;
 * - verb: third-person singular;
 * - object adjective + noun: masculine, singular, inanimate accusative.
 *
 * This lets the meaning become delightfully absurd without breaking agreement.
 */
const PART_DEFINITIONS: readonly PhrasePartDefinition[] = [
  {
    id: 'lead',
    label: 'КОГДА',
    options: [
      'Иногда',
      'По утрам',
      'После дождя',
      'В тишине',
      'Ближе к полуночи',
      'Между делом',
      'Почему-то',
      'В нужный момент',
    ],
  },
  {
    id: 'subjectAdjective',
    label: 'КАКОЙ',
    options: [
      'забытый',
      'внутренний',
      'терпеливый',
      'бумажный',
      'случайный',
      'молчаливый',
      'карманный',
      'последний',
      'невидимый',
      'сонный',
      'северный',
      'лишний',
    ],
  },
  {
    id: 'subject',
    label: 'КТО / ЧТО',
    options: [
      'компас',
      'космонавт',
      'трамвай',
      'философ',
      'понедельник',
      'чайник',
      'ветер',
      'алгоритм',
      'будильник',
      'горизонт',
      'кактус',
      'черновик',
    ],
  },
  {
    id: 'manner',
    label: 'КАК',
    options: [
      'бережно',
      'внезапно',
      'уверенно',
      'молча',
      'неохотно',
      'торжественно',
      'случайно',
      'настойчиво',
      'деликатно',
      'задумчиво',
    ],
  },
  {
    id: 'verb',
    label: 'ЧТО ДЕЛАЕТ',
    options: [
      'переписывает',
      'изобретает',
      'отменяет',
      'разгадывает',
      'собирает',
      'объясняет',
      'проверяет',
      'прячет',
      'рисует',
      'ускоряет',
      'теряет',
      'возвращает',
    ],
  },
  {
    id: 'objectAdjective',
    label: 'КАКОЙ',
    options: [
      'запасной',
      'невозможный',
      'хрупкий',
      'вечный',
      'секретный',
      'вчерашний',
      'квадратный',
      'неожиданный',
      'идеальный',
      'далёкий',
      'съедобный',
      'лишний',
    ],
  },
  {
    id: 'object',
    label: 'ЧТО',
    options: [
      'маршрут',
      'смысл',
      'план',
      'парадокс',
      'закат',
      'лабиринт',
      'понедельник',
      'ритм',
      'горизонт',
      'сон',
      'чай',
      'ответ',
    ],
  },
  {
    id: 'tail',
    label: 'ГДЕ / ЗАЧЕМ',
    options: [
      'до первого кофе',
      'на краю здравого смысла',
      'между планом и случайностью',
      'раньше всех прогнозов',
      'в двух шагах от вечности',
      'прямо посреди вторника',
      'без инструкции и свидетелей',
      'пока никто не спорит',
      'ради красивой гипотезы',
      'вопреки прогнозу погоды',
    ],
  },
];

export const TOTAL_PHRASE_COMBINATIONS = PART_DEFINITIONS.reduce(
  (total, part) => total * part.options.length,
  1,
);

function pickOptionIndex(
  optionCount: number,
  previousIndex: number | undefined,
  random: () => number,
) {
  const canExcludePrevious =
    optionCount > 1 &&
    previousIndex !== undefined &&
    previousIndex >= 0 &&
    previousIndex < optionCount;
  const candidateCount = canExcludePrevious ? optionCount - 1 : optionCount;
  const roll = random();
  const normalizedRoll = Number.isFinite(roll)
    ? Math.min(Math.max(roll, 0), 1 - Number.EPSILON)
    : 0;
  const candidateIndex = Math.floor(normalizedRoll * candidateCount);

  if (!canExcludePrevious || previousIndex === undefined) return candidateIndex;
  return candidateIndex >= previousIndex ? candidateIndex + 1 : candidateIndex;
}

export function constructPhrase(
  random: () => number = Math.random,
  previous?: ConstructedPhrase,
): ConstructedPhrase {
  const previousIndices = new Map(
    previous?.parts.map((part) => [part.id, part.optionIndex] as const) ?? [],
  );

  const parts = PART_DEFINITIONS.map((definition): PhrasePart => {
    const optionIndex = pickOptionIndex(
      definition.options.length,
      previousIndices.get(definition.id),
      random,
    );

    return {
      id: definition.id,
      label: definition.label,
      value: definition.options[optionIndex] ?? definition.options[0] ?? '',
      optionIndex,
    };
  });

  const value = (id: PhrasePartId) =>
    parts.find((part) => part.id === id)?.value ?? '';

  return {
    parts,
    text: `${value('lead')}, ${value('subjectAdjective')} ${value('subject')} ${value('manner')} ${value('verb')} ${value('objectAdjective')} ${value('object')} ${value('tail')}.`,
  };
}
