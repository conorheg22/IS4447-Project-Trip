import { Redirect } from 'expo-router';
import { useAuth } from '../hooks/useAuth';

export default function Index() {
  const { userId } = useAuth();
  return <Redirect href={userId ? '/(tabs)' : '/(auth)/login'} />;
}
