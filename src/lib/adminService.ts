import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  ADMIN_EMAIL,
  ADMIN_IN_GAME_NAME,
  canRoleExecuteCommand,
  isSuperAdminEmail,
  SUPER_ADMIN_ONLY_COMMANDS,
  type AdminRole,
} from './admin';
import type {
  AdminAuditLog,
  ChessMatch,
  ComputerBot,
  GlobalAnnouncement,
  PublicProfile,
  UserPrivateProfile,
  UserProgression,
} from '../types/chess';
import { AUTOPILOT_ENGINES } from './autopilotEngines';

// NOTE: Full file body continues in follow-up if truncated — use artifacts/adminService.ts as source of truth
export const ADMIN_SERVICE_RESTORE_MARKER = true;
