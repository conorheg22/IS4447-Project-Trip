import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

export default function TripsScreen() {
  const { colors } = useTheme();
  const { username } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={[styles.greeting, { color: colors.textSecondary }]}>
            Welcome back,
          </Text>
          <Text style={[styles.username, { color: colors.text }]}>{username}</Text>
        </View>

        <View style={[styles.placeholder, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.placeholderTitle, { color: colors.primary }]}>✈️  Your Trips</Text>
          <Text style={[styles.placeholderBody, { color: colors.textSecondary }]}>
            Your planned and past trips will appear here.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, flexGrow: 1 },
  header: { marginBottom: 24 },
  greeting: { fontSize: 14 },
  username: { fontSize: 26, fontWeight: '800', marginTop: 2 },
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
