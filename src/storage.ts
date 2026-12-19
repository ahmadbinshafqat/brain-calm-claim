import { Claim } from './types';

const KEY = 'calm-claim:claims:v1';

export function loadClaims(): Claim[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveClaims(claims: Claim[]) {
  localStorage.setItem(KEY, JSON.stringify(claims));
}
