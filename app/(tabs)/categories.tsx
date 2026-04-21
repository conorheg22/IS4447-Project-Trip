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

interface CategoryRow {
  id: number;
  name: string;
  color: string;
  icon: string;
}

const PRESET_COLORS = [
  '#6C63FF', '#00BFA6', '#FF6B6B',
  '#FFB347', '#3B82F6', '#10B981',
];

const PRESET_ICONS = [
  '✈️', '🏖️', '🏔️', '🌍', '🏛️', '🎒',
  '🚢', '🏕️', '🗺️', '🌴', '🎡', '🍜',
];

interface FormState {
  name: string;
  color: string;
  icon: string;
}

const DEFAULT_FORM: FormState = { name: '', color: PRESET_COLORS[0], icon: PRESET_ICONS[0] };

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadCategories();
    }, [userId]),
  );

  function loadCategories() {
    if (!userId) return;
    getDb()
      .getAllAsync<CategoryRow>(
        'SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC',
        [userId],
      )
      .then(setCategories);
  }

  function openAdd() {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setNameError('');
    setModalVisible(true);
  }

  function openEdit(cat: CategoryRow) {
    setEditing(cat);
    setForm({ name: cat.name, color: cat.color, icon: cat.icon });
    setNameError('');
    setModalVisible(true);
  }

  async function handleSave() {
    const trimmed = form.name.trim();
    if (!trimmed) { setNameError('Name is required'); return; }
    setNameError('');
    setSaving(true);
    try {
      const db = getDb();
      if (editing) {
        await db.runAsync(
          'UPDATE categories SET name = ?, color = ?, icon = ? WHERE id = ?',
          [trimmed, form.color, form.icon, editing.id],
        );
      } else {
        await db.runAsync(
          'INSERT INTO categories (user_id, name, color, icon) VALUES (?, ?, ?, ?)',
          [userId!, trimmed, form.color, form.icon],
        );
      }
      setModalVisible(false);
      loadCategories();
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(cat: CategoryRow) {
    Alert.alert(
      'Delete Category',
      `Delete "${cat.name}"? Trips in this category will be uncategorised.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await getDb().runAsync('DELETE FROM categories WHERE id = ?', [cat.id]);
            loadCategories();
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Categories</Text>
        <Pressable
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
          onPress={openAdd}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.addBtnText}>New</Text>
        </Pressable>
      </View>

      {categories.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="grid-outline" size={48} color={colors.textDisabled} />
          <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No categories yet</Text>
          <Text style={[styles.emptyHint, { color: colors.textDisabled }]}>Tap New to create one</Text>
        </View>
      ) : (
        <FlatList
          data={categories}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.iconCircle, { backgroundColor: item.color + '22' }]}>
                <Text style={styles.iconEmoji}>{item.icon}</Text>
              </View>
              <Text style={[styles.catName, { color: colors.text }]}>{item.name}</Text>
              <View style={[styles.colorSwatch, { backgroundColor: item.color }]} />
              <Pressable onPress={() => openEdit(item)} hitSlop={8} style={styles.actionBtn}>
                <Ionicons name="pencil-outline" size={18} color={colors.textSecondary} />
              </Pressable>
              <Pressable onPress={() => handleDelete(item)} hitSlop={8} style={styles.actionBtn}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </Pressable>
            </View>
          )}
        />
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setModalVisible(false)} />
        <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <View style={styles.sheetHandle} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {editing ? 'Edit Category' : 'New Category'}
          </Text>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Name</Text>
          <TextInput
            style={[
              styles.textInput,
              {
                backgroundColor: colors.background,
                borderColor: nameError ? colors.danger : colors.border,
                color: colors.text,
              },
            ]}
            value={form.name}
            onChangeText={(t) => { setForm((f) => ({ ...f, name: t })); setNameError(''); }}
            placeholder="e.g. Beach Holidays"
            placeholderTextColor={colors.textDisabled}
          />
          {nameError ? (
            <Text style={[styles.fieldError, { color: colors.danger }]}>{nameError}</Text>
          ) : null}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Colour</Text>
          <View style={styles.colorRow}>
            {PRESET_COLORS.map((c) => (
              <Pressable
                key={c}
                style={[
                  styles.colorOption,
                  { backgroundColor: c },
                  form.color === c && styles.colorOptionSelected,
                ]}
                onPress={() => setForm((f) => ({ ...f, color: c }))}
              >
                {form.color === c && (
                  <Ionicons name="checkmark" size={16} color="#fff" />
                )}
              </Pressable>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Icon</Text>
          <View style={styles.iconGrid}>
            {PRESET_ICONS.map((emoji) => (
              <Pressable
                key={emoji}
                style={[
                  styles.iconOption,
                  {
                    backgroundColor:
                      form.icon === emoji ? form.color + '33' : colors.background,
                    borderColor:
                      form.icon === emoji ? form.color : colors.border,
                  },
                ]}
                onPress={() => setForm((f) => ({ ...f, icon: emoji }))}
              >
                <Text style={styles.iconEmoji}>{emoji}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sheetButtons}>
            <Pressable
              style={[styles.sheetBtn, { borderColor: colors.border }]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={[styles.sheetBtnText, { color: colors.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.sheetBtn, styles.sheetBtnPrimary, { backgroundColor: colors.primary }]}
              onPress={handleSave}
              disabled={saving}
            >
              <Text style={[styles.sheetBtnText, { color: '#fff' }]}>
                {saving ? 'Saving…' : 'Save'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 16,
  },
  title: { fontSize: 26, fontWeight: '800' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyHint: { fontSize: 13 },
  list: { padding: 16, gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconEmoji: { fontSize: 22 },
  catName: { flex: 1, fontSize: 15, fontWeight: '600' },
  colorSwatch: { width: 14, height: 14, borderRadius: 7 },
  actionBtn: { padding: 4 },
  overlay: { flex: 1, backgroundColor: '#00000040' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetTitle: { fontSize: 20, fontWeight: '800', marginBottom: 20 },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  textInput: {
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 4,
  },
  fieldError: { fontSize: 12, marginBottom: 8 },
  colorRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  colorOption: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorOptionSelected: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  iconOption: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetButtons: { flexDirection: 'row', gap: 12 },
  sheetBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  sheetBtnPrimary: { borderWidth: 0 },
  sheetBtnText: { fontWeight: '700', fontSize: 15 },
});
