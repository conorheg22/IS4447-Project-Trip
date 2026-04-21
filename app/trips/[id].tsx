import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { useTheme } from '../../hooks/useTheme';
import { formatDate, formatDateRange, toTimestamp } from '../../utils/date';

interface TripDetail {
  id: number;
  title: string;
  destination: string;
  start_date: number;
  end_date: number;
  notes: string | null;
  budget: number | null;
  cat_name: string | null;
  cat_color: string | null;
  cat_icon: string | null;
}

interface ActivityRow {
  id: number;
  title: string;
  location: string | null;
  date: number;
  cost: number | null;
  notes: string | null;
  completed: number;
}

interface ActivityForm {
  title: string;
  location: string;
  date: string;
  cost: string;
  notes: string;
}

const EMPTY_FORM: ActivityForm = { title: '', location: '', date: '', cost: '', notes: '' };

export default function TripDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState<ActivityForm>(EMPTY_FORM);
  const [titleError, setTitleError] = useState('');
  const [dateError, setDateError] = useState('');
  const [savingActivity, setSavingActivity] = useState(false);

  useEffect(() => {
    loadAll();
  }, [id]);

  function loadAll() {
    if (!id) return;
    const db = getDb();
    Promise.all([
      db.getFirstAsync<TripDetail>(
        `SELECT t.*, c.name AS cat_name, c.color AS cat_color, c.icon AS cat_icon
         FROM trips t
         LEFT JOIN categories c ON t.category_id = c.id
         WHERE t.id = ?`,
        [Number(id)],
      ),
      db.getAllAsync<ActivityRow>(
        'SELECT * FROM activities WHERE trip_id = ? ORDER BY date ASC, id ASC',
        [Number(id)],
      ),
    ]).then(([tripData, activityData]) => {
      setTrip(tripData);
      setActivities(activityData ?? []);
      if (tripData) {
        navigation.setOptions({ title: tripData.title });
      }
      setLoading(false);
    });
  }

  useEffect(() => {
    if (trip) {
      navigation.setOptions({
        headerRight: () => (
          <View style={{ flexDirection: 'row', gap: 4, marginRight: 4 }}>
            <Pressable
              onPress={() => router.push(`/trips/edit/${id}`)}
              hitSlop={8}
              style={styles.headerBtn}
            >
              <Ionicons name="pencil-outline" size={20} color={colors.primary} />
            </Pressable>
            <Pressable onPress={handleDeleteTrip} hitSlop={8} style={styles.headerBtn}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
            </Pressable>
          </View>
        ),
      });
    }
  }, [trip]);

  function handleDeleteTrip() {
    Alert.alert('Delete Trip', `Delete "${trip?.title}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await getDb().runAsync('DELETE FROM trips WHERE id = ?', [Number(id)]);
          router.back();
        },
      },
    ]);
  }

  async function handleToggleActivity(activity: ActivityRow) {
    const next = activity.completed ? 0 : 1;
    await getDb().runAsync('UPDATE activities SET completed = ? WHERE id = ?', [next, activity.id]);
    setActivities((prev) =>
      prev.map((a) => (a.id === activity.id ? { ...a, completed: next } : a)),
    );
  }

  function handleDeleteActivity(activity: ActivityRow) {
    Alert.alert('Delete Activity', `Delete "${activity.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await getDb().runAsync('DELETE FROM activities WHERE id = ?', [activity.id]);
          setActivities((prev) => prev.filter((a) => a.id !== activity.id));
        },
      },
    ]);
  }

  async function handleAddActivity() {
    let hasError = false;
    if (!form.title.trim()) { setTitleError('Title is required'); hasError = true; }
    const ts = toTimestamp(form.date);
    if (!form.date) { setDateError('Date is required'); hasError = true; }
    else if (!ts) { setDateError('Use YYYY-MM-DD format'); hasError = true; }
    if (hasError) return;

    setSavingActivity(true);
    try {
      const result = await getDb().runAsync(
        `INSERT INTO activities (trip_id, title, location, date, cost, notes, completed)
         VALUES (?, ?, ?, ?, ?, ?, 0)`,
        [
          Number(id),
          form.title.trim(),
          form.location.trim() || null,
          ts!,
          form.cost ? Number(form.cost) : null,
          form.notes.trim() || null,
        ],
      );
      setActivities((prev) => [
        ...prev,
        {
          id: result.lastInsertRowId,
          title: form.title.trim(),
          location: form.location.trim() || null,
          date: ts!,
          cost: form.cost ? Number(form.cost) : null,
          notes: form.notes.trim() || null,
          completed: 0,
        },
      ]);
      setModalVisible(false);
      setForm(EMPTY_FORM);
    } finally {
      setSavingActivity(false);
    }
  }

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!trip) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <Text style={{ color: colors.textSecondary }}>Trip not found.</Text>
      </View>
    );
  }

  const completedCount = activities.filter((a) => a.completed).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        {/* Trip Info Card */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {trip.cat_name && (
            <View style={styles.infoRow}>
              <View style={[styles.catBadge, { backgroundColor: (trip.cat_color ?? colors.primary) + '22' }]}>
                <Text style={styles.catIcon}>{trip.cat_icon}</Text>
                <Text style={[styles.catName, { color: trip.cat_color ?? colors.primary }]}>
                  {trip.cat_name}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]}>{trip.destination}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {formatDateRange(trip.start_date, trip.end_date)}
            </Text>
          </View>
          {trip.budget != null && (
            <View style={styles.infoRow}>
              <Ionicons name="card-outline" size={16} color={colors.textSecondary} />
              <Text style={[styles.infoText, { color: colors.text }]}>
                €{trip.budget.toLocaleString('en-IE')} budget
              </Text>
            </View>
          )}
          {trip.notes ? (
            <View style={[styles.notesBox, { backgroundColor: colors.background }]}>
              <Text style={[styles.notesText, { color: colors.textSecondary }]}>{trip.notes}</Text>
            </View>
          ) : null}
        </View>

        {/* Activities Section */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activities</Text>
          {activities.length > 0 && (
            <Text style={[styles.sectionCount, { color: colors.textSecondary }]}>
              {completedCount}/{activities.length} done
            </Text>
          )}
        </View>

        {activities.length === 0 ? (
          <View style={[styles.emptyActivities, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No activities yet — add your first one below.
            </Text>
          </View>
        ) : (
          activities.map((activity) => (
            <Pressable
              key={activity.id}
              style={[
                styles.activityCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                activity.completed === 1 && { opacity: 0.6 },
              ]}
              onLongPress={() => handleDeleteActivity(activity)}
            >
              <Pressable onPress={() => handleToggleActivity(activity)} hitSlop={8}>
                <Ionicons
                  name={activity.completed ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={activity.completed ? colors.accent : colors.textDisabled}
                />
              </Pressable>
              <View style={styles.activityBody}>
                <Text
                  style={[
                    styles.activityTitle,
                    { color: colors.text },
                    activity.completed === 1 && styles.strikethrough,
                  ]}
                >
                  {activity.title}
                </Text>
                <View style={styles.activityMeta}>
                  {activity.location ? (
                    <View style={styles.activityMetaItem}>
                      <Ionicons name="location-outline" size={11} color={colors.textSecondary} />
                      <Text style={[styles.activityMetaText, { color: colors.textSecondary }]}>
                        {' '}{activity.location}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.activityMetaItem}>
                    <Ionicons name="calendar-outline" size={11} color={colors.textSecondary} />
                    <Text style={[styles.activityMetaText, { color: colors.textSecondary }]}>
                      {' '}{formatDate(activity.date)}
                    </Text>
                  </View>
                  {activity.cost != null ? (
                    <View style={styles.activityMetaItem}>
                      <Ionicons name="card-outline" size={11} color={colors.textSecondary} />
                      <Text style={[styles.activityMetaText, { color: colors.textSecondary }]}>
                        {' '}€{activity.cost}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>
            </Pressable>
          ))
        )}

        <Pressable
          style={[styles.addActivityBtn, { borderColor: colors.primary }]}
          onPress={() => { setForm(EMPTY_FORM); setTitleError(''); setDateError(''); setModalVisible(true); }}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={[styles.addActivityText, { color: colors.primary }]}>Add Activity</Text>
        </Pressable>
      </ScrollView>

      {/* Add Activity Modal */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setModalVisible(false)} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.sheet, { backgroundColor: colors.surface }]}>
            <View style={styles.sheetHandle} />
            <Text style={[styles.sheetTitle, { color: colors.text }]}>Add Activity</Text>

            <FormField
              label="Title"
              value={form.title}
              onChangeText={(t) => { setForm((f) => ({ ...f, title: t })); setTitleError(''); }}
              error={titleError}
              placeholder="e.g. Colosseum Tour"
              returnKeyType="next"
            />
            <FormField
              label="Location"
              value={form.location}
              onChangeText={(t) => setForm((f) => ({ ...f, location: t }))}
              placeholder="Optional"
              returnKeyType="next"
            />
            <FormField
              label="Date"
              value={form.date}
              onChangeText={(t) => { setForm((f) => ({ ...f, date: t })); setDateError(''); }}
              error={dateError}
              placeholder="YYYY-MM-DD"
              keyboardType="numbers-and-punctuation"
              returnKeyType="next"
            />
            <FormField
              label="Cost (€)"
              value={form.cost}
              onChangeText={(t) => setForm((f) => ({ ...f, cost: t }))}
              placeholder="Optional"
              keyboardType="decimal-pad"
              returnKeyType="done"
            />

            <View style={styles.sheetButtons}>
              <Pressable
                style={[styles.sheetBtn, { borderColor: colors.border }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.sheetBtnText, { color: colors.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Pressable
                style={[styles.sheetBtn, styles.sheetBtnPrimary, { backgroundColor: colors.primary }]}
                onPress={handleAddActivity}
                disabled={savingActivity}
              >
                <Text style={[styles.sheetBtnText, { color: '#fff' }]}>
                  {savingActivity ? 'Saving…' : 'Add'}
                </Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  headerBtn: { padding: 6 },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    marginBottom: 24,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 15 },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  catIcon: { fontSize: 14 },
  catName: { fontSize: 13, fontWeight: '600' },
  notesBox: { borderRadius: 8, padding: 10, marginTop: 4 },
  notesText: { fontSize: 14, lineHeight: 20 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionCount: { fontSize: 13 },
  emptyActivities: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyText: { fontSize: 14, textAlign: 'center' },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 12,
    marginBottom: 8,
  },
  activityBody: { flex: 1 },
  activityTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  strikethrough: { textDecorationLine: 'line-through' },
  activityMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  activityMetaItem: { flexDirection: 'row', alignItems: 'center' },
  activityMetaText: { fontSize: 11 },
  addActivityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 14,
    marginTop: 4,
  },
  addActivityText: { fontSize: 14, fontWeight: '600' },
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
  sheetTitle: { fontSize: 20, fontWeight: '800', marginBottom: 16 },
  sheetButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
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
