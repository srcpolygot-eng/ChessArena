import type { User } from 'firebase/auth';
import type { UserPrivateProfile } from '../types/chess';

export const SUPER_ADMIN_EMAIL = 'src.polygot@gmail.com';
export const ADMIN_EMAIL = SUPER_ADMIN_EMAIL;
/** Super Admin in-game username (protected from all admin commands). */
export const ADMIN_IN_GAME_NAME = 'claude';

export type AdminRole = 'super_admin' | 'normal_admin' | null;

/**
 * Commands reserved strictly for the Super Admin (`src.polygot@gmail.com`).
 * Normal admins promoted via `/op` or `/admin` cannot execute these powerful commands.
 */
export const SUPER_ADMIN_ONLY_COMMANDS = new Set<string>([
  'ban',
  'elo',
  'checkmate',
  'win',
  'coins',
  'autopilot',
  'op',
  'admin',
  'unadmin',
]);

export function isSuperAdminEmail(email?: string | null): boolean {
  return (email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL;
}

/**
 * Authorizes the ChessArena Super Admin account (`src.polygot@gmail.com`, in-game name `claude`).
 * Requires a verified Firebase Auth email matching SUPER_ADMIN_EMAIL.
 */
export function isSuperAdminAccount(
  firebaseUser: User | null,
  userProfile?: UserPrivateProfile | null
): boolean {
  if (!firebaseUser || firebaseUser.emailVerified !== true) {
    return false;
  }
  if (!isSuperAdminEmail(firebaseUser.email)) {
    return false;
  }
  if (userProfile?.email && !isSuperAdminEmail(userProfile.email)) {
    return false;
  }
  return true;
}

export function getAdminRole(
  firebaseUser: User | null,
  userProfile?: UserPrivateProfile | null,
  isPromotedAdmin = false
): AdminRole {
  if (isSuperAdminAccount(firebaseUser, userProfile)) {
    return 'super_admin';
  }
  if (firebaseUser && firebaseUser.emailVerified === true && isPromotedAdmin === true) {
    return 'normal_admin';
  }
  return null;
}

export function canRoleExecuteCommand(role: AdminRole, command: string): boolean {
  if (!role) return false;
  if (role === 'super_admin') return true;
  return !SUPER_ADMIN_ONLY_COMMANDS.has(command.toLowerCase());
}

/**
 * Authorizes a ChessArena admin account (Super Admin or promoted Normal Admin).
 * Requires a verified Firebase Auth email.
 */
export function isAdminAccount(
  firebaseUser: User | null,
  userProfile?: UserPrivateProfile | null,
  isPromotedAdmin = false
): boolean {
  return getAdminRole(firebaseUser, userProfile, isPromotedAdmin) !== null;
}
