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

// NOTE: Temporary minimal restore - full file being recovered
const INITIAL_FEN = STANDARD_START_FEN;

export function resolveVariantStart(variant?: MatchVariant, explicitFen?: string): { variant: MatchVariant; initialFen: string; turn: 'w' | 'b' } {
  if (variant === 'chess960') {
    let fen = explicitFen && explicitFen.trim() ? explicitFen.trim() : getChess960Position(randomChess960Id()).fen;
    try {
      const board = new Chess(fen);
      return { variant: 'chess960', initialFen: fen, turn: board.turn() };
    } catch {
      fen = getChess960Position(randomChess960Id()).fen;
      return { variant: 'chess960', initialFen: fen, turn: 'w' };
    }
  }
  if (explicitFen && explicitFen.trim() && explicitFen.trim() !== INITIAL_FEN) {
    try {
      const board = new Chess(explicitFen.trim());
      return { variant: 'standard', initialFen: board.fen(), turn: board.turn() };
    } catch {
      // fall through
    }
  }
  return { variant: 'standard', initialFen: INITIAL_FEN, turn: 'w' };
}

// Re-export critical symbols that other modules import - this file was corrupted and needs full restore from local backup
export { INITIAL_FEN };
