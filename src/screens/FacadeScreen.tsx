import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SecretGestureGate } from '@/core/SecretGestureGate';
import { useAccess } from '@/context/AccessContext';
import { addMood, listMoods } from '@/services/database.service';
import { colors, radius } from '@/theme';
import type { MoodEntry } from '@/types/models';

const PHRASES = [
  'Маленький шаг тоже меняет маршрут.',
  'Сегодня достаточно сделать главное.',
  'Не торопись — ясность любит тишину.',
  'Хорошая идея начинается с любопытства.',
  'Иногда пауза продуктивнее рывка.',
  'Собери день из вещей, которые тебе важны.',
];

const MOODS = ['😞', '😕', '😐', '🙂', '🤩'];

export function FacadeScreen() {
  const { openPin } = useAccess();
  const [phraseIndex, setPhraseIndex] = useState(0);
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
          <Text style={styles.eyebrow}>МЫСЛЬ НА СЕГОДНЯ</Text>
          <Text style={styles.heading}>Немного ясности для обычного дня</Text>
        </View>

        <Card style={styles.phraseCard}>
          <View style={styles.quoteMark}>
            <Text style={styles.quoteMarkText}>“</Text>
          </View>
          <Text style={styles.phrase}>{PHRASES[phraseIndex]}</Text>
          <Text style={styles.phraseMeta}>Фраза #{phraseIndex + 1}</Text>
        </Card>

        <Button
          label="Новая фраза"
          delayLongPress={2_000}
          onLongPress={handleLongPress}
          onPress={() => setPhraseIndex((current) => (current + 1) % PHRASES.length)}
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
  phraseCard: { minHeight: 220, justifyContent: 'space-between', overflow: 'hidden' },
  quoteMark: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.facadeSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteMarkText: { color: colors.facade, fontSize: 40, lineHeight: 50, fontWeight: '900' },
  phrase: { color: colors.ink, fontSize: 27, fontWeight: '700', lineHeight: 35 },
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
