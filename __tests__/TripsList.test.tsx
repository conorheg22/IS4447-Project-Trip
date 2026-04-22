import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import TripsScreen from '../app/(tabs)/index';

// ── Mocks ──────────────────────────────────────────────────────────────────────

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (cb: () => (() => void) | void) => require('react').useEffect(cb, []),
}));

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

const mockColors = {
  background: '#F9FAFB', surface: '#FFFFFF', border: '#E5E7EB',
  text: '#111827', textSecondary: '#6B7280', textDisabled: '#D1D5DB',
  primary: '#6C63FF', accent: '#00BFA6', danger: '#FF6B6B',
  tabBar: '#FFFFFF', tabBarActive: '#6C63FF', tabBarInactive: '#9CA3AF',
};

jest.mock('../hooks/useTheme', () => ({
  useTheme: () => ({ colors: mockColors, isDark: false }),
}));

jest.mock('../utils/date', () => ({
  formatDateRange: (s: number, e: number) => `${s}–${e}`,
}));

// ── Test data ─────────────────────────────────────────────────────────────────

const SAMPLE_TRIPS = [
  { id: 1, title: 'Rome City Break', destination: 'Rome, Italy', start_date: 1749513600, end_date: 1750118400, cat_color: '#6C63FF', cat_icon: '🏛️' },
  { id: 2, title: 'Bali Beach Holiday', destination: 'Bali, Indonesia', start_date: 1753920000, end_date: 1755129600, cat_color: '#00BFA6', cat_icon: '🏖️' },
];

const mockGetAllAsync = jest.fn();

jest.mock('../db/client', () => ({
  getDb: () => ({ getAllAsync: mockGetAllAsync }),
}));

jest.mock('../hooks/useAuth', () => ({
  useAuth: () => ({ userId: 1, username: 'testuser' }),
}));

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('TripsScreen', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows username greeting after load', async () => {
    mockGetAllAsync.mockResolvedValue(SAMPLE_TRIPS);
    const { findByText } = render(<TripsScreen />);
    expect(await findByText('testuser')).toBeTruthy();
  });

  it('renders a card for each trip', async () => {
    mockGetAllAsync.mockResolvedValue(SAMPLE_TRIPS);
    const { findByText } = render(<TripsScreen />);
    expect(await findByText('Rome City Break')).toBeTruthy();
    expect(await findByText('Bali Beach Holiday')).toBeTruthy();
  });

  it('shows destination text on trip cards', async () => {
    mockGetAllAsync.mockResolvedValue(SAMPLE_TRIPS);
    const { findByText } = render(<TripsScreen />);
    expect(await findByText('Rome, Italy')).toBeTruthy();
  });

  it('shows empty state when there are no trips', async () => {
    mockGetAllAsync.mockResolvedValue([]);
    const { findByText } = render(<TripsScreen />);
    expect(await findByText('No trips yet')).toBeTruthy();
  });

  it('shows hint text in empty state', async () => {
    mockGetAllAsync.mockResolvedValue([]);
    const { findByText } = render(<TripsScreen />);
    expect(await findByText('Tap + to plan your first trip')).toBeTruthy();
  });

  it('renders without error and loads data', async () => {
    mockGetAllAsync.mockResolvedValue([]);
    render(<TripsScreen />);
    await waitFor(() => expect(mockGetAllAsync).toHaveBeenCalled());
  });

  it('calls getDb with the correct SQL query', async () => {
    mockGetAllAsync.mockResolvedValue(SAMPLE_TRIPS);
    render(<TripsScreen />);
    await waitFor(() => expect(mockGetAllAsync).toHaveBeenCalledTimes(1));
    const [sql] = mockGetAllAsync.mock.calls[0];
    expect(sql).toContain('FROM trips');
    expect(sql).toContain('LEFT JOIN categories');
    expect(sql).toContain('user_id = ?');
  });

  it('passes userId as query parameter', async () => {
    mockGetAllAsync.mockResolvedValue([]);
    render(<TripsScreen />);
    await waitFor(() => expect(mockGetAllAsync).toHaveBeenCalled());
    const [, params] = mockGetAllAsync.mock.calls[0];
    expect(params).toContain(1); // userId = 1 from mock
  });
});
