import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/client';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

interface MonthBar { label: string; count: number }
interface Stats { trips: number; activities: number; totalDuration: number; totalBudget: number }

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_H = 180;
const PAD = { top: 12, right: 16, bottom: 32, left: 36 };

function BarChart({ data, barColor, labelColor, gridColor }: {
  data: MonthBar[]; barColor: string; labelColor: string; gridColor: string;
}) {
  if (!data.length) return null;
  const width = SCREEN_WIDTH - 48;
  const drawW = width - PAD.left - PAD.right;
  const drawH = CHART_H - PAD.top - PAD.bottom;
  const maxVal = Math.max(...data.map((d) => d.count), 1);
  const barW = (drawW / data.length) * 0.55;
  const step = drawW / data.length;

  const gridLines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <Svg width={width} height={CHART_H}>
      {/* Horizontal grid lines */}
      {gridLines.map((pct) => {
        const y = PAD.top + drawH - pct * drawH;
        return (
          <Line key={pct} x1={PAD.left} y1={y} x2={PAD.left + drawW} y2={y}
            stroke={gridColor} strokeWidth={0.5} />
        );
      })}

      {/* Y-axis labels */}
      {gridLines.filter((p) => p > 0).map((pct) => {
        const y = PAD.top + drawH - pct * drawH;
        return (
          <SvgText key={pct} x={PAD.left - 4} y={y + 4} textAnchor="end"
            fontSize={10} fill={labelColor}>
            {Math.round(pct * maxVal)}
          </SvgText>
        );
      })}

      {/* Bars */}
      {data.map((d, i) => {
        const barH = (d.count / maxVal) * drawH;
        const x = PAD.left + i * step + (step - barW) / 2;
        const y = PAD.top + drawH - barH;
        return (
          <Rect key={i} x={x} y={y} width={barW} height={Math.max(barH, 1)}
            rx={4} fill={barColor} />
        );
      })}

      {/* X-axis labels */}
      {data.map((d, i) => {
        const x = PAD.left + i * step + step / 2;
        return (
          <SvgText key={i} x={x} y={CHART_H - 6} textAnchor="middle"
            fontSize={10} fill={labelColor}>
            {d.label}
          </SvgText>
        );
      })}
    </Svg>
  );
}

export default function InsightsScreen() {
  const { colors } = useTheme();
  const { userId } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthBar[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      load();
    }, [userId]),
  );

  async function load() {
    setLoading(true);
    const db = getDb();

    const [tripCount, actCount, durationRow, budgetRow] = await Promise.all([
      db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM trips WHERE user_id = ?', [userId!]),
      db.getFirstAsync<{ n: number }>(
        'SELECT COUNT(*) AS n FROM activities a JOIN trips t ON a.trip_id = t.id WHERE t.user_id = ?',
        [userId!],
      ),
      db.getFirstAsync<{ total: number }>(
        'SELECT COALESCE(SUM(a.duration), 0) AS total FROM activities a JOIN trips t ON a.trip_id = t.id WHERE t.user_id = ?',
        [userId!],
      ),
      db.getFirstAsync<{ total: number }>(
        'SELECT COALESCE(SUM(budget), 0) AS total FROM trips WHERE user_id = ?',
        [userId!],
      ),
    ]);

    setStats({
      trips: tripCount?.n ?? 0,
      activities: actCount?.n ?? 0,
      totalDuration: durationRow?.total ?? 0,
      totalBudget: budgetRow?.total ?? 0,
    });

    // Trips per month — last 6 months
    const rows = await db.getAllAsync<{ month: string; count: number }>(
      `SELECT strftime('%m/%Y', datetime(start_date, 'unixepoch')) AS month,
              strftime('%Y%m', datetime(start_date, 'unixepoch')) AS sort_key,
              COUNT(*) AS count
       FROM trips WHERE user_id = ?
       GROUP BY sort_key ORDER BY sort_key DESC LIMIT 6`,
      [userId!],
    );

    setMonthlyData(
      rows.reverse().map((r) => ({
        label: r.month.substring(0, 2) + '/' + r.month.substring(5, 7),
        count: r.count,
      })),
    );
    setLoading(false);
  }

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>Insights</Text>

        {/* Summary stats */}
        <View style={styles.statsGrid}>
          {[
            { label: 'Trips', value: String(stats?.trips ?? 0), icon: '✈️' },
            { label: 'Activities', value: String(stats?.activities ?? 0), icon: '📋' },
            { label: 'Hours', value: (stats?.totalDuration ?? 0).toFixed(1), icon: '⏱️' },
            { label: 'Budget', value: `€${Math.round(stats?.totalBudget ?? 0)}`, icon: '💶' },
          ].map((s) => (
            <View key={s.label} style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={styles.statEmoji}>{s.icon}</Text>
              <Text style={[styles.statValue, { color: colors.text }]}>{s.value}</Text>
              <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Bar chart */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Trips by Month</Text>
          {monthlyData.length === 0 ? (
            <Text style={[styles.chartEmpty, { color: colors.textSecondary }]}>No trip data yet</Text>
          ) : (
            <BarChart
              data={monthlyData}
              barColor={colors.primary}
              labelColor={colors.textSecondary}
              gridColor={colors.border}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 20 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  statCard: {
    width: (SCREEN_WIDTH - 40 - 12) / 2 - 6,
    borderRadius: 16, borderWidth: 1, padding: 16, alignItems: 'center', gap: 4,
  },
  statEmoji: { fontSize: 24, marginBottom: 2 },
  statValue: { fontSize: 22, fontWeight: '800' },
  statLabel: { fontSize: 12 },
  chartCard: { borderRadius: 16, borderWidth: 1, padding: 16 },
  chartTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  chartEmpty: { fontSize: 14, textAlign: 'center', paddingVertical: 20 },
});
