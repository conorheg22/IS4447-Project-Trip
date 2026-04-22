import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/client';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

interface TargetRow {
  id: number;
  title: string;
  type: 'weekly' | 'monthly';
  metric: 'count' | 'duration';
  target_value: number;
  category_id: number | null;
  cat_name: string | null;
  cat_color: string | null;
  cat_icon: string | null;
  progress: number;
}

interface CategoryRow { id: number; name: string; color: string; icon: string }

interface FormState {
  title: string;
  type: 'weekly' | 'monthly';
  metric: 'count' | 'duration';
  value: string;
  categoryId: number | null;
}

const DEFAULT_FORM: FormState = { title: '', type: 'monthly', metric: 'count', value: '', categoryId: null };

function periodStart(type: 'weekly' | 'monthly'): number {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (type === 'weekly') {
    const day = now.getDay();
    now.setDate(now.getDate() + (day === 0 ? -6 : 1 - day));
  } else {
    now.setDate(1);
  }
  return Math.floor(now.getTime() / 1000);
}

export default function TargetsScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const [targets, setTargets] = useState<TargetRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<TargetRow | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [titleError, setTitleError] = useState('');
  const [valueError, setValueError] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(useCallback(() => { load(); }, [userId]));

  async function load() {
    if (!userId) return;
    const db = getDb();
    const rows = await db.getAllAsync<Omit<TargetRow, 'progress'>>(
      `SELECT t.*, c.name AS cat_name, c.color AS cat_color, c.icon AS cat_icon
       FROM targets t LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? ORDER BY t.created_at DESC`,
      [userId],
    );
    const cats = await db.getAllAsync<CategoryRow>(
      'SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC',
      [userId],
    );

    const withProgress = await Promise.all(
      rows.map(async (row) => {
        const start = periodStart(row.type);
        const col = row.metric === 'duration' ? 'COALESCE(a.duration, 0)' : 'a.count';
        let query = `
          SELECT COALESCE(SUM(${col}), 0) AS progress
          FROM activities a JOIN trips tr ON a.trip_id = tr.id
          WHERE tr.user_id = ? AND a.date >= ?`;
        const params: (number | null)[] = [userId, start];
        if (row.category_id !== null) { query += ' AND a.category_id = ?'; params.push(row.category_id); }
        const result = await db.getFirstAsync<{ progress: number }>(query, params);
        return { ...row, progress: result?.progress ?? 0 };
      }),
    );

    setTargets(withProgress);
    setCategories(cats);
  }

  function openAdd() {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setTitleError(''); setValueError('');
    setModalVisible(true);
  }

  function openEdit(t: TargetRow) {
    setEditing(t);
    setForm({ title: t.title, type: t.type, metric: t.metric, value: String(t.target_value), categoryId: t.category_id });
    setTitleError(''); setValueError('');
    setModalVisible(true);
  }

  async function handleSave() {
    if (!form.title.trim()) { setTitleError('Title is required'); return; }
    const val = Number(form.value);
    if (!form.value || isNaN(val) || val <= 0) { setValueError('Enter a valid target value'); return; }
    setTitleError(''); setValueError('');
    setSaving(true);
    try {
      const db = getDb();
      if (editing) {
        await db.runAsync(
          'UPDATE targets SET title=?, type=?, metric=?, target_value=?, category_id=? WHERE id=?',
          [form.title.trim(), form.type, form.metric, val, form.categoryId, editing.id],
        );
      } else {
        await db.runAsync(
          'INSERT INTO targets (user_id, category_id, title, type, metric, target_value) VALUES (?,?,?,?,?,?)',
          [userId!, form.categoryId, form.title.trim(), form.type, form.metric, val],
        );
      }
      setModalVisible(false);
      load();
    } finally { setSaving(false); }
  }

  function handleDelete(t: TargetRow) {
    Alert.alert('Delete Target', `Delete "${t.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => { await getDb().runAsync('DELETE FROM targets WHERE id=?', [t.id]); load(); },
      },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Targets</Text>
        <Pressable style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={openAdd}>
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>New</Text>
        </Pressable>
      </View>

      {targets.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="trophy-outline" size={48} color={colors.textDisabled} />
          <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No targets yet</Text>
          <Text style={[styles.emptyHint, { color: colors.textDisabled }]}>Tap New to set a goal</Text>
        </View>
      ) : (
        <FlatList
          data={targets}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const pct = Math.min(item.progress / item.target_value, 1);
            const done = pct >= 1;
            return (
              <Pressable
                style={[styles.card, { backgroundColor: colors.surface, borderColor: done ? colors.accent : colors.border }]}
                onLongPress={() => handleDelete(item)}
                onPress={() => openEdit(item)}
              >
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>
                    <View style={styles.badgeRow}>
                      <View style={[styles.badge, { backgroundColor: colors.primary + '22' }]}>
                        <Text style={[styles.badgeText, { color: colors.primary }]}>{item.type}</Text>
                      </View>
                      <View style={[styles.badge, { backgroundColor: colors.accent + '22' }]}>
                        <Text style={[styles.badgeText, { color: colors.accent }]}>{item.metric}</Text>
                      </View>
                      {item.cat_name && (
                        <View style={[styles.badge, { backgroundColor: (item.cat_color ?? colors.primary) + '22' }]}>
                          <Text style={styles.badgeEmoji}>{item.cat_icon}</Text>
                          <Text style={[styles.badgeText, { color: item.cat_color ?? colors.primary }]}>
                            {item.cat_name}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  {done && <Ionicons name="checkmark-circle" size={22} color={colors.accent} />}
                </View>

                <View style={styles.progressRow}>
                  <View style={[styles.progressBg, { backgroundColor: colors.borderSubtle }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${pct * 100}%` as any, backgroundColor: done ? colors.accent : colors.primary },
                      ]}
                    />
                  </View>
                  <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>
                    {item.metric === 'duration'
                      ? `${item.progress.toFixed(1)}h / ${item.target_value}h`
                      : `${item.progress} / ${item.target_value}`}
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <Pressable style={styles.overlay} onPress={() => setModalVisible(false)} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.handle} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {editing ? 'Edit Target' : 'New Target'}
          </Text>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Title</Text>
          <TextInput
            style={[styles.textInput, { backgroundColor: colors.background, borderColor: titleError ? colors.danger : colors.border, color: colors.text }]}
            value={form.title}
            onChangeText={(t) => { setForm((f) => ({ ...f, title: t })); setTitleError(''); }}
            placeholder="e.g. Run 20 km this month"
            placeholderTextColor={colors.textDisabled}
          />
          {titleError ? <Text style={[styles.fieldError, { color: colors.danger }]}>{titleError}</Text> : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Period</Text>
          <View style={styles.segmentRow}>
            {(['weekly', 'monthly'] as const).map((opt) => (
              <Pressable
                key={opt}
                style={[styles.segment, { backgroundColor: form.type === opt ? colors.primary : colors.background, borderColor: form.type === opt ? colors.primary : colors.border }]}
                onPress={() => setForm((f) => ({ ...f, type: opt }))}
              >
                <Text style={[styles.segmentText, { color: form.type === opt ? '#fff' : colors.textSecondary }]}>
                  {opt.charAt(0).toUpperCase() + opt.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Metric</Text>
          <View style={styles.segmentRow}>
            {(['count', 'duration'] as const).map((opt) => (
              <Pressable
                key={opt}
                style={[styles.segment, { backgroundColor: form.metric === opt ? colors.primary : colors.background, borderColor: form.metric === opt ? colors.primary : colors.border }]}
                onPress={() => setForm((f) => ({ ...f, metric: opt }))}
              >
                <Text style={[styles.segmentText, { color: form.metric === opt ? '#fff' : colors.textSecondary }]}>
                  {opt === 'count' ? 'Count' : 'Duration (hrs)'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Goal Value</Text>
          <TextInput
            style={[styles.textInput, { backgroundColor: colors.background, borderColor: valueError ? colors.danger : colors.border, color: colors.text }]}
            value={form.value}
            onChangeText={(t) => { setForm((f) => ({ ...f, value: t })); setValueError(''); }}
            placeholder="e.g. 10"
            placeholderTextColor={colors.textDisabled}
            keyboardType="decimal-pad"
          />
          {valueError ? <Text style={[styles.fieldError, { color: colors.danger }]}>{valueError}</Text> : null}

          {categories.length > 0 && (
            <>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Category (optional)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipScroll}>
                <Pressable
                  style={[styles.chip, { backgroundColor: form.categoryId === null ? colors.primary + '22' : colors.background, borderColor: form.categoryId === null ? colors.primary : colors.border }]}
                  onPress={() => setForm((f) => ({ ...f, categoryId: null }))}
                >
                  <Text style={[styles.chipText, { color: form.categoryId === null ? colors.primary : colors.textSecondary }]}>All</Text>
                </Pressable>
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[styles.chip, { backgroundColor: form.categoryId === cat.id ? cat.color + '22' : colors.background, borderColor: form.categoryId === cat.id ? cat.color : colors.border }]}
                    onPress={() => setForm((f) => ({ ...f, categoryId: cat.id }))}
                  >
                    <Text style={styles.chipEmoji}>{cat.icon}</Text>
                    <Text style={[styles.chipText, { color: form.categoryId === cat.id ? cat.color : colors.textSecondary }]}>{cat.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}

          <View style={styles.sheetBtns}>
            <Pressable style={[styles.sheetBtn, { borderColor: colors.border }]} onPress={() => setModalVisible(false)}>
              <Text style={[styles.sheetBtnText, { color: colors.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Pressable style={[styles.sheetBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={handleSave} disabled={saving}>
              <Text style={[styles.sheetBtnText, { color: '#fff' }]}>{saving ? 'Saving…' : 'Save'}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  title: { fontSize: 26, fontWeight: '800' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyHint: { fontSize: 13 },
  list: { padding: 16, gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 6 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  badgeEmoji: { fontSize: 11 },
  badgeText: { fontSize: 11, fontWeight: '600' },
  progressRow: { gap: 6 },
  progressBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  progressLabel: { fontSize: 12, textAlign: 'right' },
  overlay: { flex: 1, backgroundColor: '#00000040' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: '#D1D5DB', alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 20, fontWeight: '800', marginBottom: 20 },
  fieldLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6, marginTop: 12 },
  textInput: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, marginBottom: 2 },
  fieldError: { fontSize: 12, marginBottom: 4 },
  segmentRow: { flexDirection: 'row', gap: 10, marginBottom: 4 },
  segment: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
  segmentText: { fontSize: 13, fontWeight: '600' },
  chipScroll: { marginBottom: 16 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, marginRight: 8 },
  chipEmoji: { fontSize: 14 },
  chipText: { fontSize: 13, fontWeight: '600' },
  sheetBtns: { flexDirection: 'row', gap: 12, marginTop: 16 },
  sheetBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5 },
  sheetBtnText: { fontWeight: '700', fontSize: 15 },
});
