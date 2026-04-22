import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/client';
import { useTheme } from '../../hooks/useTheme';
import { formatDate, formatDateRange } from '../../utils/date';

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
  date: number;
  duration: number | null;
  count: number;
  notes: string | null;
  completed: number;
  cat_icon: string | null;
  cat_color: string | null;
}

export default function TripDetailScreen() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [activities, setActivities] = useState<ActivityRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Reload activities each time screen is focused (e.g. returning from add/edit)
  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const db = getDb();
      Promise.all([
        db.getFirstAsync<TripDetail>(
          `SELECT t.*, c.name AS cat_name, c.color AS cat_color, c.icon AS cat_icon
           FROM trips t LEFT JOIN categories c ON t.category_id = c.id
           WHERE t.id = ?`,
          [Number(id)],
        ),
        db.getAllAsync<ActivityRow>(
          `SELECT a.*, c.icon AS cat_icon, c.color AS cat_color
           FROM activities a LEFT JOIN categories c ON a.category_id = c.id
           WHERE a.trip_id = ? ORDER BY a.date ASC, a.id ASC`,
          [Number(id)],
        ),
      ]).then(([tripData, activityData]) => {
        setTrip(tripData);
        setActivities(activityData ?? []);
        setLoading(false);
      });
    }, [id]),
  );

  useEffect(() => {
    if (!trip) return;
    navigation.setOptions({
      title: trip.title,
      headerRight: () => (
        <View style={{ flexDirection: 'row', marginRight: 4 }}>
          <Pressable onPress={() => router.push(`/trips/edit/${id}`)} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="pencil-outline" size={20} color={colors.primary} />
          </Pressable>
          <Pressable onPress={handleDeleteTrip} hitSlop={8} style={styles.headerBtn}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
        </View>
      ),
    });
  }, [trip]);

  function handleDeleteTrip() {
    Alert.alert('Delete Trip', `Delete "${trip?.title}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await getDb().runAsync('DELETE FROM trips WHERE id = ?', [Number(id)]);
          router.back();
        },
      },
    ]);
  }

  async function handleToggle(activity: ActivityRow) {
    const next = activity.completed ? 0 : 1;
    await getDb().runAsync('UPDATE activities SET completed = ? WHERE id = ?', [next, activity.id]);
    setActivities((prev) => prev.map((a) => (a.id === activity.id ? { ...a, completed: next } : a)));
  }

  function handleDeleteActivity(activity: ActivityRow) {
    Alert.alert('Delete Activity', `Delete "${activity.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          await getDb().runAsync('DELETE FROM activities WHERE id = ?', [activity.id]);
          setActivities((prev) => prev.filter((a) => a.id !== activity.id));
        },
      },
    ]);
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

        {/* Trip info card */}
        <View style={[styles.infoCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {trip.cat_name && (
            <View style={[styles.catBadge, { backgroundColor: (trip.cat_color ?? colors.primary) + '22' }]}>
              <Text style={styles.catEmoji}>{trip.cat_icon}</Text>
              <Text style={[styles.catLabel, { color: trip.cat_color ?? colors.primary }]}>{trip.cat_name}</Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Ionicons name="location-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]}>{trip.destination}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="calendar-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.infoText, { color: colors.text }]}>
              {formatDateRange(trip.start_date, trip.end_date)}
            </Text>
          </View>
          {trip.budget != null && (
            <View style={styles.infoRow}>
              <Ionicons name="card-outline" size={15} color={colors.textSecondary} />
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

        {/* Activities */}
        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Activities</Text>
          {activities.length > 0 && (
            <Text style={[styles.sectionCount, { color: colors.textSecondary }]}>
              {completedCount}/{activities.length} done
            </Text>
          )}
        </View>

        {activities.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              No activities yet — tap + to add one.
            </Text>
          </View>
        ) : (
          activities.map((activity) => (
            <Pressable
              key={activity.id}
              style={[
                styles.actCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
                activity.completed === 1 && { opacity: 0.55 },
              ]}
              onLongPress={() => handleDeleteActivity(activity)}
            >
              <Pressable onPress={() => handleToggle(activity)} hitSlop={8}>
                <Ionicons
                  name={activity.completed ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={activity.completed ? colors.accent : colors.textDisabled}
                />
              </Pressable>

              <View style={styles.actBody}>
                <Text
                  style={[
                    styles.actTitle,
                    { color: colors.text },
                    activity.completed === 1 && { textDecorationLine: 'line-through' },
                  ]}
                >
                  {activity.title}
                </Text>
                <View style={styles.actMeta}>
                  <Ionicons name="calendar-outline" size={11} color={colors.textSecondary} />
                  <Text style={[styles.actMetaText, { color: colors.textSecondary }]}>
                    {' '}{formatDate(activity.date)}
                  </Text>
                  {activity.duration != null && (
                    <>
                      <Text style={[styles.actMetaText, { color: colors.textDisabled }]}> · </Text>
                      <Ionicons name="time-outline" size={11} color={colors.textSecondary} />
                      <Text style={[styles.actMetaText, { color: colors.textSecondary }]}>
                        {' '}{activity.duration}h
                      </Text>
                    </>
                  )}
                  {activity.count > 1 && (
                    <>
                      <Text style={[styles.actMetaText, { color: colors.textDisabled }]}> · </Text>
                      <Text style={[styles.actMetaText, { color: colors.textSecondary }]}>
                        ×{activity.count}
                      </Text>
                    </>
                  )}
                </View>
              </View>

              <Pressable
                onPress={() => router.push(`/activities/edit/${activity.id}`)}
                hitSlop={8}
                style={styles.actEditBtn}
              >
                <Ionicons name="pencil-outline" size={16} color={colors.textSecondary} />
              </Pressable>
            </Pressable>
          ))
        )}

        <View style={{ height: 80 }} />
      </ScrollView>

      {/* FAB */}
      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => router.push(`/activities/new?trip_id=${id}`)}
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  headerBtn: { padding: 6 },
  infoCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 10, marginBottom: 24 },
  catBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12,
  },
  catEmoji: { fontSize: 14 },
  catLabel: { fontSize: 13, fontWeight: '600' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 15 },
  notesBox: { borderRadius: 8, padding: 10, marginTop: 4 },
  notesText: { fontSize: 14, lineHeight: 20 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 18, fontWeight: '700' },
  sectionCount: { fontSize: 13 },
  emptyBox: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, padding: 20, alignItems: 'center', marginBottom: 12 },
  emptyText: { fontSize: 14, textAlign: 'center' },
  actCard: {
    flexDirection: 'row', alignItems: 'flex-start',
    borderRadius: 12, borderWidth: 1, padding: 12, gap: 12, marginBottom: 8,
  },
  actBody: { flex: 1 },
  actTitle: { fontSize: 14, fontWeight: '600', marginBottom: 4 },
  actMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  actMetaText: { fontSize: 11 },
  actEditBtn: { padding: 4, marginTop: 2 },
  fab: {
    position: 'absolute', bottom: 24, right: 24,
    width: 56, height: 56, borderRadius: 28,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2, shadowRadius: 8, elevation: 6,
  },
});
