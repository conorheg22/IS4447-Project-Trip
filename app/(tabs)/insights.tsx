import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../hooks/useTheme';

export default function InsightsScreen() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <View style={styles.container}>
        <Text style={[styles.title, { color: colors.text }]}>Insights</Text>
        <View style={[styles.placeholder, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.placeholderTitle, { color: colors.primary }]}>📊  Stats &amp; Insights</Text>
          <Text style={[styles.placeholderBody, { color: colors.textSecondary }]}>
            Trip stats, spending breakdowns and travel patterns will appear here.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 24 },
  placeholder: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    gap: 10,
  },
  placeholderTitle: { fontSize: 18, fontWeight: '700' },
  placeholderBody: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
