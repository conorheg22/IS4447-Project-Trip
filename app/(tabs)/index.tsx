import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/client';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { formatDateRange } from '../../utils/date';

interface TripRow {
  id: number;
  title: string;
  destination: string;
  start_date: number;
  end_date: number;
  cat_color: string | null;
  cat_icon: string | null;
}

export default function TripsScreen() {
  const { colors } = useTheme();
  const { userId, username } = useAuth();
  const router = useRouter();
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      setLoading(true);
      getDb()
        .getAllAsync<TripRow>(
          `SELECT t.id, t.title, t.destination, t.start_date, t.end_date,
                  c.color AS cat_color, c.icon AS cat_icon
           FROM trips t
           LEFT JOIN categories c ON t.category_id = c.id
           WHERE t.user_id = ?
           ORDER BY t.start_date DESC`,
          [userId],
        )
        .then(setTrips)
        .finally(() => setLoading(false));
    }, [userId]),
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.header}>
        <View>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>Welcome back</Text>
          <Text style={[styles.username, { color: colors.text }]}>{username}</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : trips.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="airplane-outline" size={52} color={colors.textDisabled} />
          <Text style={[styles.emptyTitle, { color: colors.textSecondary }]}>No trips yet</Text>
          <Text style={[styles.emptyHint, { color: colors.textDisabled }]}>Tap + to plan your first trip</Text>
        </View>
      ) : (
        <FlatList
          data={trips}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={() => router.push(`/trips/${item.id}`)}
            >
              <View
                style={[
                  styles.categoryBadge,
                  { backgroundColor: (item.cat_color ?? colors.primary) + '22' },
                ]}
              >
                <Text style={styles.categoryIcon}>{item.cat_icon ?? '✈️'}</Text>
              </View>

              <View style={styles.cardBody}>
                <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <View style={styles.cardMeta}>
                  <Ionicons name="location-outline" size={12} color={colors.textSecondary} />
                  <Text style={[styles.cardMetaText, { color: colors.textSecondary }]} numberOfLines={1}>
                    {' '}{item.destination}
                  </Text>
                </View>
                <View style={styles.cardMeta}>
                  <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
                  <Text style={[styles.cardMetaText, { color: colors.textSecondary }]}>
                    {' '}{formatDateRange(item.start_date, item.end_date)}
                  </Text>
                </View>
              </View>

              <Ionicons name="chevron-forward" size={18} color={colors.textDisabled} />
            </Pressable>
          )}
        />
      )}

      <Pressable
        style={[styles.fab, { backgroundColor: colors.primary }]}
        onPress={() => router.push('/trips/new')}
      >
        <Ionicons name="add" size={30} color="#fff" />
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  greeting: { fontSize: 13 },
  username: { fontSize: 26, fontWeight: '800', marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyHint: { fontSize: 13 },
  list: { padding: 16, gap: 10, paddingBottom: 100 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  categoryBadge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIcon: { fontSize: 22 },
  cardBody: { flex: 1, gap: 3 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardMeta: { flexDirection: 'row', alignItems: 'center' },
  cardMetaText: { fontSize: 12 },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
});
