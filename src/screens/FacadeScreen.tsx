import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import {
  constructPhrase,
  TOTAL_PHRASE_COMBINATIONS,
} from '@/core/phrase-constructor';
import { SecretGestureGate } from '@/core/SecretGestureGate';
import { useAccess } from '@/context/AccessContext';
import { addMood, listMoods } from '@/services/database.service';
import { colors, radius } from '@/theme';
import type { MoodEntry } from '@/types/models';

const MOODS = ['😞', '😕', '😐', '🙂', '🤩'];
const COMBINATION_MILLIONS = Math.floor(TOTAL_PHRASE_COMBINATIONS / 1_000_000);

export function FacadeScreen() {
  const { openPin } = useAccess();
  const [phrase, setPhrase] = useState(() => constructPhrase());
  const [phraseNumber, setPhraseNumber] = useState(1);
  const [moods, setMoods] = useState<MoodEntry[]>([]);
  const secretGesture = useRef(new SecretGestureGate());

  const refreshMoods = useCallback(() => {
    void listMoods().then(setMoods).catch(() => undefined);
  }, []);

  useEffect(refreshMoods, [refreshMoods]);

  const handleTitleTap = () => {
    secretGesture.current.registerTitleTap();
  };

  const handleLongPress = () => {
    if (secretGesture.current.consumeMainButtonLongPress()) openPin();
  };

  const chooseMood = async (mood: string) => {
    await addMood(mood);
    refreshMoods();
  };

  const buildNewPhrase = () => {
    setPhrase((current) => constructPhrase(Math.random, current));
    setPhraseNumber((current) => current + 1);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={handleTitleTap} hitSlop={14}>
            <Text style={styles.brand}>Фразомер</Text>
          </Pressable>
          <View style={styles.headerIcon}>
            <Ionicons name="sparkles-outline" size={22} color={colors.facade} />
          </View>
        </View>

        <View style={styles.intro}>
          <Text style={styles.eyebrow}>СЛУЧАЙНОСТЬ С ГРАММАТИКОЙ</Text>
          <Text style={styles.heading}>Собери мысль, которой ещё не было</Text>
        </View>

        <Card style={styles.phraseCard}>
          <View style={styles.constructorHeader}>
            <View style={styles.quoteMark}>
              <Ionicons name="dice-outline" size={25} color={colors.facade} />
            </View>
            <View style={styles.constructorHeading}>
              <Text style={styles.constructorTitle}>КОНСТРУКТОР ФРАЗ</Text>
              <Text style={styles.constructorHint}>восемь независимых деталей</Text>
            </View>
          </View>

          <Text style={styles.phrase}>{phrase.text}</Text>

          <View style={styles.partsGrid}>
            {phrase.parts.map((part) => (
              <View key={part.id} style={styles.partChip}>
                <Text style={styles.partLabel}>{part.label}</Text>
                <Text style={styles.partValue}>{part.value}</Text>
              </View>
            ))}
          </View>

          <Text style={styles.phraseMeta}>
            Сборка #{phraseNumber} · более {COMBINATION_MILLIONS} млн сочетаний
          </Text>
        </Card>

        <Button
          label="Собрать новую фразу"
          delayLongPress={2_000}
          onLongPress={handleLongPress}
          onPress={buildNewPhrase}
        />

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Как прошёл день?</Text>
          <Text style={styles.sectionHint}>одна отметка — уже наблюдение</Text>
        </View>
        <Card style={styles.moodCard}>
          <View style={styles.moods}>
            {MOODS.map((mood) => (
              <Pressable key={mood} onPress={() => void chooseMood(mood)} style={styles.moodButton}>
                <Text style={styles.moodEmoji}>{mood}</Text>
              </Pressable>
            ))}
          </View>
          {moods.length > 0 && (
            <View style={styles.recentRow}>
              <Text style={styles.recentLabel}>Последние:</Text>
              <Text style={styles.recentMoods}>{moods.map((entry) => entry.mood).join('  ')}</Text>
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 20, paddingBottom: 40, gap: 18 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: colors.ink, fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  headerIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.facadeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { marginTop: 18, gap: 8 },
  eyebrow: { color: colors.facade, fontWeight: '800', fontSize: 12, letterSpacing: 1.5 },
  heading: { color: colors.ink, fontWeight: '900', fontSize: 32, lineHeight: 38, letterSpacing: -1 },
  phraseCard: { gap: 20, overflow: 'hidden' },
  constructorHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  constructorHeading: { flex: 1, gap: 2 },
  constructorTitle: { color: colors.facade, fontSize: 12, fontWeight: '900', letterSpacing: 1.1 },
  constructorHint: { color: colors.muted, fontSize: 12 },
  quoteMark: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.facadeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phrase: { color: colors.ink, fontSize: 25, fontWeight: '700', lineHeight: 34 },
  partsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  partChip: {
    maxWidth: '100%',
    backgroundColor: colors.paper,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
  },
  partLabel: { color: colors.facade, fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  partValue: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  phraseMeta: { color: colors.muted, fontSize: 13 },
  sectionHeader: { marginTop: 8, gap: 3 },
  sectionTitle: { color: colors.ink, fontSize: 21, fontWeight: '800' },
  sectionHint: { color: colors.muted, fontSize: 13 },
  moodCard: { gap: 16 },
  moods: { flexDirection: 'row', justifyContent: 'space-between' },
  moodButton: {
    width: 50,
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodEmoji: { fontSize: 25 },
  recentRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  recentLabel: { color: colors.muted, fontSize: 13 },
  recentMoods: { fontSize: 17 },
});
