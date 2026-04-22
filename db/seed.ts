import { toTimestamp } from '../utils/date';
import { getDb } from './client';

const CATEGORIES = [
  { name: 'City Breaks',    color: '#6C63FF', icon: '🏛️' },
  { name: 'Beach Holidays', color: '#00BFA6', icon: '🏖️' },
  { name: 'Adventure',      color: '#FF6B6B', icon: '🏔️' },
];

export async function seedDb(userId: number): Promise<void> {
  const db = getDb();

  const { count } = (await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM categories WHERE user_id = ?',
    [userId],
  ))!;
  if (count > 0) return; // already seeded

  // ── Categories ──────────────────────────────────────────────────────────────
  const catIds: number[] = [];
  for (const cat of CATEGORIES) {
    const r = await db.runAsync(
      'INSERT INTO categories (user_id, name, color, icon) VALUES (?, ?, ?, ?)',
      [userId, cat.name, cat.color, cat.icon],
    );
    catIds.push(r.lastInsertRowId);
  }
  const [cityId, beachId, adventureId] = catIds;

  // ── Trips ────────────────────────────────────────────────────────────────────
  const romeResult = await db.runAsync(
    `INSERT INTO trips (user_id, category_id, title, destination, start_date, end_date, notes, budget)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId, cityId, 'Rome City Break', 'Rome, Italy',
      toTimestamp('2025-06-10')!, toTimestamp('2025-06-17')!,
      'Exploring the Eternal City — history, food and art.', 1200,
    ],
  );

  const baliResult = await db.runAsync(
    `INSERT INTO trips (user_id, category_id, title, destination, start_date, end_date, notes, budget)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId, beachId, 'Bali Beach Holiday', 'Bali, Indonesia',
      toTimestamp('2025-08-01')!, toTimestamp('2025-08-14')!,
      'Relaxing beach holiday with a taste of local culture.', 2000,
    ],
  );

  const romeId   = romeResult.lastInsertRowId;
  const baliId   = baliResult.lastInsertRowId;

  // ── Activities (Rome) ────────────────────────────────────────────────────────
  const romeActivities = [
    { title: 'Colosseum Tour',       date: '2025-06-11', duration: 3,   count: 1, notes: 'Book skip-the-line tickets in advance.' },
    { title: 'Vatican Museums',      date: '2025-06-12', duration: 4,   count: 1, notes: 'Arrive early to beat the queues.' },
    { title: 'Trastevere Walk',      date: '2025-06-13', duration: 2,   count: 1, notes: null },
    { title: 'Pasta Making Class',   date: '2025-06-14', duration: 3,   count: 1, notes: 'Evening class in a local kitchen.' },
  ];

  for (const act of romeActivities) {
    await db.runAsync(
      `INSERT INTO activities (trip_id, category_id, title, date, duration, count, notes, completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [romeId, cityId, act.title, toTimestamp(act.date)!, act.duration, act.count, act.notes],
    );
  }

  // ── Activities (Bali) ────────────────────────────────────────────────────────
  const baliActivities = [
    { title: 'Ubud Rice Terraces',     date: '2025-08-02', duration: 4, count: 1, notes: 'Sunrise hike — worth the early start.' },
    { title: 'Uluwatu Temple',         date: '2025-08-05', duration: 2, count: 1, notes: 'Kecak fire dance at sunset.' },
    { title: 'Surf Lessons',           date: '2025-08-07', duration: 2, count: 3, notes: 'Beginner-friendly beach break.' },
    { title: 'Beach Sunset & Dinner',  date: '2025-08-10', duration: 3, count: 1, notes: null },
  ];

  for (const act of baliActivities) {
    await db.runAsync(
      `INSERT INTO activities (trip_id, category_id, title, date, duration, count, notes, completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
      [baliId, beachId, act.title, toTimestamp(act.date)!, act.duration, act.count, act.notes],
    );
  }

  // ── Targets ──────────────────────────────────────────────────────────────────
  await db.runAsync(
    `INSERT INTO targets (user_id, category_id, title, type, metric, target_value)
     VALUES (?, NULL, ?, ?, ?, ?)`,
    [userId, 'Complete 10 Activities', 'monthly', 'count', 10],
  );

  await db.runAsync(
    `INSERT INTO targets (user_id, category_id, title, type, metric, target_value)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [userId, beachId, 'Log 20 Beach Hours', 'monthly', 'duration', 20],
  );
}
