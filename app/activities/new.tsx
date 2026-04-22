import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import FormField from '../../components/FormField';
import { getDb } from '../../db/client';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { toTimestamp } from '../../utils/date';

interface CategoryRow { id: number; name: string; color: string; icon: string }

interface FormErrors {
  title?: string;
  date?: string;
  duration?: string;
  count?: string;
}

export default function NewActivityScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const { trip_id } = useLocalSearchParams<{ trip_id: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  const [title, setTitle]         = useState('');
  const [date, setDate]           = useState('');
  const [duration, setDuration]   = useState('');
  const [count, setCount]         = useState('1');
  const [notes, setNotes]         = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [errors, setErrors]       = useState<FormErrors>({});
  const [saving, setSaving]       = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: 'Add Activity' });
    if (userId) {
      getDb()
        .getAllAsync<CategoryRow>(
          'SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC',
          [userId],
        )
        .then(setCategories);
    }
  }, [userId]);

  function validate(): FormErrors {
    const e: FormErrors = {};
    if (!title.trim()) e.title = 'Name is required';
    if (!date) e.date = 'Date is required';
    else if (!toTimestamp(date)) e.date = 'Use YYYY-MM-DD format';
    if (duration && (isNaN(Number(duration)) || Number(duration) < 0)) e.duration = 'Enter a valid number of hours';
    const cnt = Number(count);
    if (!count || isNaN(cnt) || cnt < 1 || !Number.isInteger(cnt)) e.count = 'Count must be a whole number ≥ 1';
    return e;
  }

  async function handleSave() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      const result = await getDb().runAsync(
        `INSERT INTO activities (trip_id, category_id, title, date, duration, count, notes, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        [
          Number(trip_id),
          categoryId,
          title.trim(),
          toTimestamp(date)!,
          duration ? Number(duration) : null,
          Number(count),
          notes.trim() || null,
        ],
      );
      router.back();
    } catch {
      setErrors({ title: 'Failed to save. Please try again.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          <FormField
            label="Activity Name"
            value={title}
            onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }}
            error={errors.title}
            placeholder="e.g. Colosseum Tour"
            returnKeyType="next"
          />
          <FormField
            label="Date"
            value={date}
            onChangeText={(t) => { setDate(t); setErrors((e) => ({ ...e, date: undefined })); }}
            error={errors.date}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
          />
          <FormField
            label="Duration (hours)"
            value={duration}
            onChangeText={(t) => { setDuration(t); setErrors((e) => ({ ...e, duration: undefined })); }}
            error={errors.duration}
            placeholder="Optional, e.g. 2.5"
            keyboardType="decimal-pad"
            returnKeyType="next"
          />
          <FormField
            label="Count"
            value={count}
            onChangeText={(t) => { setCount(t); setErrors((e) => ({ ...e, count: undefined })); }}
            error={errors.count}
            placeholder="1"
            keyboardType="number-pad"
            returnKeyType="next"
          />
          <FormField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional"
            multiline
            numberOfLines={3}
            style={{ minHeight: 72, textAlignVertical: 'top' }}
          />

          {categories.length > 0 && (
            <View style={styles.catSection}>
              <Text style={[styles.catLabel, { color: colors.textSecondary }]}>CATEGORY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Pressable
                  style={[
                    styles.chip,
                    {
                      backgroundColor: categoryId === null ? colors.primary + '22' : colors.surface,
                      borderColor: categoryId === null ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setCategoryId(null)}
                >
                  <Text style={[styles.chipText, { color: categoryId === null ? colors.primary : colors.textSecondary }]}>
                    None
                  </Text>
                </Pressable>
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: categoryId === cat.id ? cat.color + '22' : colors.surface,
                        borderColor: categoryId === cat.id ? cat.color : colors.border,
                      },
                    ]}
                    onPress={() => setCategoryId(cat.id)}
                  >
                    <Text style={styles.chipEmoji}>{cat.icon}</Text>
                    <Text style={[styles.chipText, { color: categoryId === cat.id ? cat.color : colors.textSecondary }]}>
                      {cat.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          <Pressable
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: colors.primary, opacity: pressed || saving ? 0.75 : 1 },
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Activity</Text>
              </>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 40 },
  catSection: { marginBottom: 16 },
  catLabel: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, marginRight: 8,
  },
  chipEmoji: { fontSize: 15 },
  chipText: { fontSize: 13, fontWeight: '600' },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 12, paddingVertical: 15, marginTop: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
