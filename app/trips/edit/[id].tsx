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
import FormField from '../../../components/FormField';
import { getDb } from '../../../db/client';
import { useAuth } from '../../../hooks/useAuth';
import { useTheme } from '../../../hooks/useTheme';
import { fromTimestamp, toTimestamp } from '../../../utils/date';

interface CategoryRow { id: number; name: string; color: string; icon: string }

interface FormErrors {
  title?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  budget?: string;
}

export default function EditTripScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [notes, setNotes] = useState('');
  const [budget, setBudget] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: 'Edit Trip' });
    if (!id || !userId) return;
    const db = getDb();
    Promise.all([
      db.getFirstAsync<{
        title: string; destination: string; start_date: number;
        end_date: number; notes: string | null; budget: number | null; category_id: number | null;
      }>('SELECT * FROM trips WHERE id = ?', [Number(id)]),
      db.getAllAsync<CategoryRow>(
        'SELECT * FROM categories WHERE user_id = ? ORDER BY name ASC',
        [userId],
      ),
    ]).then(([trip, cats]) => {
      if (trip) {
        setTitle(trip.title);
        setDestination(trip.destination);
        setStartDate(fromTimestamp(trip.start_date));
        setEndDate(fromTimestamp(trip.end_date));
        setNotes(trip.notes ?? '');
        setBudget(trip.budget != null ? String(trip.budget) : '');
        setCategoryId(trip.category_id);
      }
      setCategories(cats);
      setLoaded(true);
    });
  }, [id, userId]);

  function validate(): FormErrors {
    const e: FormErrors = {};
    if (!title.trim()) e.title = 'Title is required';
    if (!destination.trim()) e.destination = 'Destination is required';
    if (!startDate) {
      e.startDate = 'Start date is required';
    } else if (!toTimestamp(startDate)) {
      e.startDate = 'Use YYYY-MM-DD format';
    }
    if (!endDate) {
      e.endDate = 'End date is required';
    } else if (!toTimestamp(endDate)) {
      e.endDate = 'Use YYYY-MM-DD format';
    } else if (toTimestamp(endDate)! < toTimestamp(startDate)!) {
      e.endDate = 'End date must be after start date';
    }
    if (budget && isNaN(Number(budget))) {
      e.budget = 'Budget must be a number';
    }
    return e;
  }

  async function handleSave() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setSaving(true);
    try {
      await getDb().runAsync(
        `UPDATE trips
         SET title = ?, destination = ?, start_date = ?, end_date = ?,
             notes = ?, budget = ?, category_id = ?
         WHERE id = ?`,
        [
          title.trim(),
          destination.trim(),
          toTimestamp(startDate)!,
          toTimestamp(endDate)!,
          notes.trim() || null,
          budget ? Number(budget) : null,
          categoryId,
          Number(id),
        ],
      );
      router.back();
    } catch {
      setErrors({ title: 'Failed to save. Please try again.' });
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <FormField
            label="Trip Name"
            value={title}
            onChangeText={(t) => { setTitle(t); setErrors((e) => ({ ...e, title: undefined })); }}
            error={errors.title}
            placeholder="Summer in Italy"
            returnKeyType="next"
          />
          <FormField
            label="Destination"
            value={destination}
            onChangeText={(t) => { setDestination(t); setErrors((e) => ({ ...e, destination: undefined })); }}
            error={errors.destination}
            placeholder="Rome, Italy"
            returnKeyType="next"
          />
          <FormField
            label="Start Date"
            value={startDate}
            onChangeText={(t) => { setStartDate(t); setErrors((e) => ({ ...e, startDate: undefined })); }}
            error={errors.startDate}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
          />
          <FormField
            label="End Date"
            value={endDate}
            onChangeText={(t) => { setEndDate(t); setErrors((e) => ({ ...e, endDate: undefined })); }}
            error={errors.endDate}
            placeholder="YYYY-MM-DD"
            keyboardType="numbers-and-punctuation"
            returnKeyType="next"
          />
          <FormField
            label="Budget (€)"
            value={budget}
            onChangeText={(t) => { setBudget(t); setErrors((e) => ({ ...e, budget: undefined })); }}
            error={errors.budget}
            placeholder="Optional"
            keyboardType="decimal-pad"
            returnKeyType="next"
          />
          <FormField
            label="Notes"
            value={notes}
            onChangeText={setNotes}
            placeholder="Optional notes…"
            multiline
            numberOfLines={3}
            style={{ minHeight: 72, textAlignVertical: 'top' }}
          />

          {categories.length > 0 && (
            <View style={styles.categorySection}>
              <Text style={[styles.categoryLabel, { color: colors.textSecondary }]}>CATEGORY</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Pressable
                  style={[
                    styles.categoryChip,
                    {
                      backgroundColor: categoryId === null ? colors.primary + '22' : colors.surface,
                      borderColor: categoryId === null ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => setCategoryId(null)}
                >
                  <Text style={[styles.categoryChipText, { color: categoryId === null ? colors.primary : colors.textSecondary }]}>
                    None
                  </Text>
                </Pressable>
                {categories.map((cat) => (
                  <Pressable
                    key={cat.id}
                    style={[
                      styles.categoryChip,
                      {
                        backgroundColor: categoryId === cat.id ? cat.color + '22' : colors.surface,
                        borderColor: categoryId === cat.id ? cat.color : colors.border,
                      },
                    ]}
                    onPress={() => setCategoryId(cat.id)}
                  >
                    <Text style={styles.categoryChipIcon}>{cat.icon}</Text>
                    <Text style={[styles.categoryChipText, { color: categoryId === cat.id ? cat.color : colors.textSecondary }]}>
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
                <Text style={styles.saveBtnText}>Save Changes</Text>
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
  categorySection: { marginBottom: 16 },
  categoryLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    marginRight: 8,
  },
  categoryChipIcon: { fontSize: 16 },
  categoryChipText: { fontSize: 13, fontWeight: '600' },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 12,
    paddingVertical: 15,
    marginTop: 8,
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
