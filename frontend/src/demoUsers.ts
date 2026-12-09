/** Seed users from the backend seed script (ids 1–8 after seeding). */
export const DEMO_USERS = [
  { id: 1, name: 'Anna', city: 'Stockholm' },
  { id: 2, name: 'Erik', city: 'Stockholm' },
  { id: 3, name: 'Lena', city: 'Stockholm' },
  { id: 4, name: 'Sara', city: 'Malmö' },
  { id: 5, name: 'Johan', city: 'Malmö' },
  { id: 6, name: 'Omar', city: 'Göteborg' },
  { id: 7, name: 'Maria', city: 'Göteborg' },
  { id: 8, name: 'Karin', city: 'Uppsala' },
] as const;

export type DemoUser = (typeof DEMO_USERS)[number];

const STORAGE_KEY = 'freefood.demoUserId';

export function getStoredUserId(): number {
  try {
    const id = Number(localStorage.getItem(STORAGE_KEY));
    if (DEMO_USERS.some((u) => u.id === id)) return id;
  } catch {
    /* ignore */
  }
  return DEMO_USERS[0].id;
}

export function setStoredUserId(id: number): void {
  localStorage.setItem(STORAGE_KEY, String(id));
}

export function getDemoUser(id: number): DemoUser {
  return DEMO_USERS.find((u) => u.id === id) ?? DEMO_USERS[0];
}
