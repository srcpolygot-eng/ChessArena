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

export async function createUserProfileAtomic(params: {
  uid: string;
  username: string;
  displayName: string;
  email: string;
  photoURL: string;
}): Promise<void> {
  const username = params.username.trim();
  const usernameLower = username.toLowerCase();
  const formatErr = validateUsernameFormat(username);
  if (formatErr) throw new Error(formatErr);

  const displayName = sanitizeDisplayName(params.displayName);
  const photoURL = sanitizePhotoURL(params.photoURL);
  const email = params.email.trim().slice(0, 254);

  const usernameRef = doc(db, 'usernames', usernameLower);
  const userRef = doc(db, 'users', params.uid);
  const publicRef = doc(db, 'publicProfiles', params.uid);

  try {
    await runTransaction(db, async (tx) => {
      const existingUsername = await tx.get(usernameRef);
      if (existingUsername.exists()) {
        throw new Error('That username is already taken. Please choose another.');
      }
      const existingUser = await tx.get(userRef);
      if (existingUser.exists()) {
        throw new Error('Profile already exists for this account.');
      }

      const now = serverTimestamp();

      tx.set(usernameRef, {
        uid: params.uid,
        username,
        createdAt: now,
      });

      tx.set(userRef, {
        uid: params.uid,
        username,
        usernameLower,
        displayName,
        email,
        photoURL,
        rating: 1200,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        checkmates: 0,
        puzzlesSolved: 0,
        puzzleRating: 1000,
        solvedPuzzleIds: [],
        settings: DEFAULT_USER_SETTINGS,
        onlineStatus: 'online',
        lastSeen: now,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(publicRef, {
        uid: params.uid,
        username,
        usernameLower,
        displayName,
        photoURL,
        rating: 1200,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        checkmates: 0,
        puzzlesSolved: 0,
        onlineStatus: 'online',
        isPublic: true,
        lastSeen: now,
        createdAt: now,
        updatedAt: now,
      });
    });
  } catch (error) {
    if (error instanceof Error && (error.message.includes('already taken') || error.message.includes('already exists'))) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `users/${params.uid}`);
  }
}
