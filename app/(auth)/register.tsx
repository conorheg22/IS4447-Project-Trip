import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import FormField from '../../components/FormField';
import { getDb } from '../../db/client';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../hooks/useTheme';
import { hashPassword } from '../../utils/hash';

interface FormErrors {
  username?: string;
  password?: string;
  confirm?: string;
  general?: string;
}

export default function RegisterScreen() {
  const { colors } = useTheme();
  const { login } = useAuth();
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  function validate(): FormErrors {
    const e: FormErrors = {};
    const u = username.trim();
    if (!u) {
      e.username = 'Username is required';
    } else if (u.length < 3) {
      e.username = 'Username must be at least 3 characters';
    } else if (!/^[a-zA-Z0-9_]+$/.test(u)) {
      e.username = 'Only letters, numbers and underscores allowed';
    }
    if (!password) {
      e.password = 'Password is required';
    } else if (password.length < 6) {
      e.password = 'Password must be at least 6 characters';
    }
    if (!confirm) {
      e.confirm = 'Please confirm your password';
    } else if (confirm !== password) {
      e.confirm = 'Passwords do not match';
    }
    return e;
  }

  async function handleRegister() {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setSubmitting(true);

    try {
      const db = getDb();
      const normalised = username.trim().toLowerCase();

      const existing = await db.getFirstAsync<{ id: number }>(
        'SELECT id FROM users WHERE username = ?',
        [normalised]
      );
      if (existing) {
        setErrors({ username: 'Username is already taken' });
        return;
      }

      const hash = hashPassword(password);
      const result = await db.runAsync(
        'INSERT INTO users (username, password_hash) VALUES (?, ?)',
        [normalised, hash]
      );

      await login(result.lastInsertRowId, normalised);
      router.replace('/(tabs)');
    } catch (err) {
      setErrors({ general: 'Registration failed. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={[styles.logo, { color: colors.primary }]}>TripTracker</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Create your account
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, shadowColor: colors.shadow }]}>
          <FormField
            label="Username"
            value={username}
            onChangeText={(t) => { setUsername(t); setErrors((e) => ({ ...e, username: undefined })); }}
            error={errors.username}
            placeholder="your_username"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <FormField
            ref={passwordRef}
            label="Password"
            value={password}
            onChangeText={(t) => { setPassword(t); setErrors((e) => ({ ...e, password: undefined })); }}
            error={errors.password}
            placeholder="Min. 6 characters"
            secureTextEntry
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <FormField
            ref={confirmRef}
            label="Confirm Password"
            value={confirm}
            onChangeText={(t) => { setConfirm(t); setErrors((e) => ({ ...e, confirm: undefined })); }}
            error={errors.confirm}
            placeholder="Re-enter password"
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={handleRegister}
          />

          {errors.general ? (
            <View style={[styles.generalError, { backgroundColor: colors.danger + '18', borderColor: colors.danger + '40' }]}>
              <Text style={[styles.generalErrorText, { color: colors.danger }]}>{errors.general}</Text>
            </View>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.btn,
              { backgroundColor: colors.primary, opacity: pressed || submitting ? 0.75 : 1 },
            ]}
            onPress={handleRegister}
            disabled={submitting}
          >
            {submitting
              ? <ActivityIndicator color="#fff" />
              : <Text style={styles.btnText}>Create Account</Text>}
          </Pressable>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.textSecondary }]}>
            Already have an account?{' '}
          </Text>
          <Pressable onPress={() => router.back()}>
            <Text style={[styles.link, { color: colors.primary }]}>Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
  },
  card: {
    borderRadius: 16,
    padding: 24,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  generalError: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  generalErrorText: {
    fontSize: 13,
    textAlign: 'center',
  },
  btn: {
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  btnText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {
    fontSize: 14,
  },
  link: {
    fontSize: 14,
    fontWeight: '700',
  },
});
