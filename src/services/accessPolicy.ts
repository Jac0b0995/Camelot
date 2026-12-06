import type { Profile } from '../types';

export type AccessDecision = 'allow' | 'pending' | 'suspended' | 'expired';

/** Decisión única de acceso. Pura: sin React ni red. `nowMs` = hora efectiva (servidor). */
export function evaluateAccess(
  p: Pick<Profile, 'role' | 'access_status' | 'membership_expires_at'>,
  nowMs: number,
): AccessDecision {
  if (p.role === 'admin') return 'allow';
  switch (p.access_status) {
    case 'free':
      return 'allow';
    case 'pending':
      return 'pending';
    case 'suspended':
      return 'suspended';
    case 'paid': {
      const t = p.membership_expires_at ? Date.parse(p.membership_expires_at) : NaN;
      return Number.isFinite(t) && t > nowMs ? 'allow' : 'expired';
    }
  }
}
