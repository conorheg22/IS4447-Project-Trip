import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDb } from '../../db/client';
import { seedDb } from '../../db/seed';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';

export default function ProfileScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const { username, userId, logout } = useAuth();
  const router = useRouter();

  async function handleLogout() {
    await logout();
    router.replace('/(auth)/login');
  }

  function handleLoadSampleData() {
    if (!userId) return;
    Alert.alert(
      'Load Sample Data',
      'This will add 3 categories, 2 trips, 8 activities and 2 targets to your account. Existing data will not be changed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Load',
          onPress: async () => {
            await seedDb(userId);
            Alert.alert('Done', 'Sample data loaded successfully.');
          },
        },
      ],
    );
  }

  function handleDeleteAccount() {
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all your trips, activities and targets. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: async () => {
            if (userId) {
              await getDb().runAsync('DELETE FROM users WHERE id = ?', [userId]);
            }
            await logout();
            router.replace('/(auth)/register');
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>

        {/* Avatar card */}
        <View style={[styles.avatarCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
            <Text style={styles.avatarText}>{username?.[0]?.toUpperCase() ?? '?'}</Text>
          </View>
          <Text style={[styles.username, { color: colors.text }]}>{username}</Text>
          <Text style={[styles.userSub, { color: colors.textSecondary }]}>Trip Planner</Text>
        </View>

        {/* Settings card */}
        <View style={[styles.settingsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingLeft}>
              <View style={[styles.settingIcon, { backgroundColor: colors.primary + '22' }]}>
                <Ionicons name="moon-outline" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.settingLabel, { color: colors.text }]}>Dark Mode</Text>
            </View>
            <Switch
              value={isDark}
              onValueChange={toggleTheme}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* Actions */}
        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={handleLoadSampleData}
        >
          <Ionicons name="flask-outline" size={20} color={colors.text} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>Load Sample Data</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textDisabled} style={{ marginLeft: 'auto' }} />
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={20} color={colors.text} />
          <Text style={[styles.actionLabel, { color: colors.text }]}>Sign Out</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.textDisabled} style={{ marginLeft: 'auto' }} />
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            { backgroundColor: colors.danger + '12', borderColor: colors.danger + '30', opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={handleDeleteAccount}
        >
          <Ionicons name="trash-outline" size={20} color={colors.danger} />
          <Text style={[styles.actionLabel, { color: colors.danger }]}>Delete Account</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.danger + '60'} style={{ marginLeft: 'auto' }} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 26, fontWeight: '800', marginBottom: 20 },
  avatarCard: {
    borderRadius: 16, borderWidth: 1, padding: 24,
    alignItems: 'center', gap: 8, marginBottom: 16,
  },
  avatar: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: '700' },
  username: { fontSize: 20, fontWeight: '700' },
  userSub: { fontSize: 13 },
  settingsCard: { borderRadius: 16, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  settingRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  settingLabel: { fontSize: 15, fontWeight: '500' },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    borderRadius: 14, borderWidth: 1, paddingHorizontal: 16,
    paddingVertical: 15, marginBottom: 10,
  },
  actionLabel: { fontSize: 15, fontWeight: '600' },
});
