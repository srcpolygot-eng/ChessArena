import type { User } from 'firebase/auth';
import type { UserPrivateProfile } from '../types/chess';

export const ADMIN_EMAIL = 'src.polygot@gmail.com';
export const ADMIN_IN_GAME_NAME = 'alex';

/**
 * Authorizes the ChessArena admin account (`src.polygot@gmail.com`, in-game name `alex`).
 * Requires a verified Firebase Auth email matching ADMIN_EMAIL.
 */
export function isAdminAccount(
  firebaseUser: User | null,
  userProfile?: UserPrivateProfile | null,
  isPromotedAdmin = false
): boolean {
  if (!firebaseUser || firebaseUser.emailVerified !== true) {
    return false;
  }
  const authEmail = firebaseUser.email?.trim().toLowerCase();
  if (authEmail === ADMIN_EMAIL) {
    if (userProfile?.email && userProfile.email.trim().toLowerCase() !== ADMIN_EMAIL) {
      return false;
    }
    return true;
  }
  return isPromotedAdmin === true;
}
