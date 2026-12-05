import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { Chess } from 'chess.js';
import { db, handleFirestoreError, OperationType } from './firebase';
import { calculateEloDeltas, validateMoveAuthoritatively } from './chessEngine';
import { getChess960Position, randomChess960Id, STANDARD_START_FEN } from './chess960';
import { computeNextRewardClaim, getLocalDateKey, getYesterdayDateKey } from './rewardsAndStreaks';
import { sanitizePhotoURL } from './avatarUpload';
import {
  DEFAULT_USER_SETTINGS,
  type ChatMessage,
  type ChessMatch,
  type ComputerBot,
  type MatchMode,
  type MatchVariant,
  type PublicProfile,
  type UserPrivateProfile,
  type UserProgression,
  type UserSettings,
} from '../types/chess';

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,24}$/;

class MoveValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoveValidationError';
  }
}

export function validateUsernameFormat(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 24) return 'Username must be at most 24 characters.';
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, and underscores (no spaces or emails).';
  }
  return null;
}

export function sanitizeDisplayName(raw: string): string {
  const cleaned = raw.trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'Chess Player';
}

export { sanitizePhotoURL };

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const lower = username.trim().toLowerCase();
  if (validateUsernameFormat(username)) return false;
  const path = `usernames/${lower}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', lower));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return false;
  }
}
