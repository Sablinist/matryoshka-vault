import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAccess } from '@/context/AccessContext';
import { BackupPanel } from '@/screens/vault/BackupPanel';
import { GalleryPanel } from '@/screens/vault/GalleryPanel';
import { PrivateNotesPanel } from '@/screens/vault/PrivateNotesPanel';
import { colors, radius } from '@/theme';

type Tab = 'notes' | 'gallery' | 'backup';

const TABS: { id: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'notes', label: 'Заметки', icon: 'document-text-outline' },
  { id: 'gallery', label: 'Галерея', icon: 'images-outline' },
  { id: 'backup', label: 'Backup', icon: 'archive-outline' },
];

export function VaultScreen() {
  const { lock } = useAccess();
  const [tab, setTab] = useState<Tab>('notes');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.brandRow}>
          <View style={styles.shield}>
            <Ionicons name="shield-half" size={20} color={colors.white} />
          </View>
          <View>
            <Text style={styles.eyebrow}>ПРИВАТНОЕ ХРАНИЛИЩЕ</Text>
            <Text style={styles.title}>{TABS.find((item) => item.id === tab)?.label}</Text>
          </View>
        </View>
        <Pressable accessibilityLabel="Заблокировать" onPress={lock} style={styles.lockButton}>
          <Ionicons name="lock-closed" size={19} color={colors.vault} />
        </Pressable>
      </View>

      <View style={styles.content}>
        {tab === 'notes' && <PrivateNotesPanel />}
        {tab === 'gallery' && <GalleryPanel />}
        {tab === 'backup' && <BackupPanel />}
      </View>

      <View style={styles.tabs}>
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <Pressable key={item.id} onPress={() => setTab(item.id)} style={styles.tab}>
              <Ionicons name={item.icon} size={22} color={active ? colors.vault : colors.muted} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  shield: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.vault, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { color: colors.vault, fontSize: 9, fontWeight: '900', letterSpacing: 1.4 },
  title: { color: colors.ink, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  lockButton: { width: 43, height: 43, borderRadius: radius.pill, backgroundColor: colors.vaultSoft, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1 },
  tabs: { minHeight: 70, flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line, paddingBottom: 4 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  tabLabel: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  tabLabelActive: { color: colors.vault },
});
