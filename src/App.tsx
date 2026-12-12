import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { Loader2, Crown, Ban, LogOut, Megaphone, Terminal, X, Swords, Check } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { getAdminRole, isAdminAccount } from './lib/admin';
import {
  abortInactiveMatch,
  acceptMatchInvitation,
  applyMatchStatsForUser,
  claimDailyReward,
  ensureUserProgression,
  fetchLeaderboardProfiles,
  fetchPublicProfile,
  joinPrivateMatchByCode,
  rejectMatchInvitation,
  sendMatchInvitation,
  updateOnlinePresence,
  updateUserSettings,
} from './lib/firestoreService';
import { loadLocalPlayPreferences, saveLocalPlayPreferences } from './lib/localPreferences';
import { MINIMAX_H3_ULTRA, MINIMAX_G2_ULTRA } from './lib/chessEngine';
import {
  DEFAULT_USER_SETTINGS,
  type ChessMatch,
  type ComputerBot,
  type FriendRequest,
  type Friendship,
  type GlobalAnnouncement,
  type LocalPlayPreferences,
  type MatchInvitation,
  type NavSection,
  type PublicProfile,
  type UserPrivateProfile,
  type UserProgression,
  type UserSettings,
} from './types/chess';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { HomeDashboard } from './components/HomeDashboard';
import { PlayHub, type PlayHubTab } from './components/PlayHub';
import { MatchArena } from './components/MatchArena';
import { PassAndPlayArena, type PassAndPlayOptions } from './components/PassAndPlayArena';
import { PuzzlesView, type PuzzleMode } from './components/PuzzlesView';
import { CoachView } from './components/CoachView';
import { ChatView } from './components/ChatView';
import { FriendsView } from './components/FriendsView';
import { LeaderboardView } from './components/LeaderboardView';
import { MatchHistoryView } from './components/MatchHistoryView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { AdminCommandBox } from './components/AdminCommandBox';
import { AdminPanelView } from './components/AdminPanelView';
import { ChessAudioProvider } from './contexts/ChessAudioContext';
import { PlayerAvatar } from './components/PlayerAvatar';
import { playChessSound } from './lib/sound';
import type { AdminCoachSessionContext } from './lib/adminService';

function ChessArenaApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [userProfile, setUserProfile] = useState<UserPrivateProfile | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  // Navigation & view state
  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [playTab, setPlayTab] = useState<PlayHubTab>('online');
  const [puzzleInitialMode, setPuzzleInitialMode] = useState<PuzzleMode>('library');
  const [activeMatchId, setActiveMatchId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem('chess_arena_active_match');
    } catch {
      return null;
    }
  });
  const [passAndPlayOptions, setPassAndPlayOptions] = useState<PassAndPlayOptions | null>(null);
  const [guestSoundEnabled, setGuestSoundEnabled] = useState(true);
  const [viewingProfileUid, setViewingProfileUid] = useState<string | null>(null);
  const [replayMatchTarget, setReplayMatchTarget] = useState<ChessMatch | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [localPrefs, setLocalPrefs] = useState<LocalPlayPreferences>(() => loadLocalPlayPreferences());
  const [claimingReward, setClaimingReward] = useState(false);

  // Real-time collections
  const [progression, setProgression] = useState<UserProgression | null>(null);
  const [matches, setMatches] = useState<ChessMatch[]>([]);
  const [friendships, setFriendships] = useState<Friendship[]>([]);
  const [friends, setFriends] = useState<PublicProfile[]>([]);
  const [incomingFriendReqs, setIncomingFriendReqs] = useState<FriendRequest[]>([]);
  const [outgoingFriendReqs, setOutgoingFriendReqs] = useState<FriendRequest[]>([]);
  const [incomingInvites, setIncomingInvites] = useState<MatchInvitation[]>([]);
  const [outgoingInvites, setOutgoingInvites] = useState<MatchInvitation[]>([]);
  const [leaderboardPreview, setLeaderboardPreview] = useState<PublicProfile[]>([]);
  const [announcement, setAnnouncement] = useState<GlobalAnnouncement | null>(null);
  const [dismissedAnnouncementKey, setDismissedAnnouncementKey] = useState<string | null>(null);
  const [isCommandBoxOpen, setIsCommandBoxOpen] = useState(false);
  const [autopilotState, setAutopilotState] = useState<{
    enabled: boolean;
    engine: ComputerBot;
  } | null>(null);
  const [currentActiveMatch, setCurrentActiveMatch] = useState<ChessMatch | null>(null);
  const [coachSession, setCoachSession] = useState<AdminCoachSessionContext | null>(null);
  const [isPromotedAdmin, setIsPromotedAdmin] = useState(false);

  const [emailVerifyVersion, setEmailVerifyVersion] = useState(0);
  const [respondingInviteId, setRespondingInviteId] = useState<string | null>(null);
  const [dismissedInviteIds, setDismissedInviteIds] = useState<Set<string>>(() => new Set());

  const handledJoinCodeRef = useRef<boolean>(false);
  const acceptedInviteIdsRef = useRef<Set<string>>(new Set());
  const rejectedInviteIdsRef = useRef<Set<string>>(new Set());
  const seenIncomingInviteIdsRef = useRef<Set<string>>(new Set());
  const knownMatchIdsRef = useRef<Set<string>>(new Set());
  const outInvInitializedRef = useRef<boolean>(false);
  const inInvInitializedRef = useRef<boolean>(false);
  const matchesInitializedRef = useRef<boolean>(false);
  const activeMatchIdRef = useRef<string | null>(activeMatchId);
  activeMatchIdRef.current = activeMatchId;
  const soundEnabledRef = useRef<boolean>(userProfile?.settings?.soundEnabled ?? true);
  soundEnabledRef.current = userProfile?.settings?.soundEnabled ?? true;
  const toastTimerRef = useRef<number | null>(null);
  const sessionStartMsRef = useRef<number>(Date.now());
  const kickHandledRef = useRef<boolean>(false);

  const adminRole = getAdminRole(firebaseUser, userProfile, isPromotedAdmin);
  const isAdmin = isAdminAccount(firebaseUser, userProfile, isPromotedAdmin);

  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setIsPromotedAdmin(false);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'admins', firebaseUser.uid),
      (snap) => {
        setIsPromotedAdmin(snap.exists());
      },
      () => {
        setIsPromotedAdmin(false);
      }
    );
    return () => unsub();
  }, [firebaseUser, emailVerifyVersion]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  // Persist activeMatchId across page refreshes so players seamlessly reconnect
  useEffect(() => {
    try {
      if (activeMatchId) sessionStorage.setItem('chess_arena_active_match', activeMatchId);
      else sessionStorage.removeItem('chess_arena_active_match');
    } catch {
      // ignore
    }
  }, [activeMatchId]);

  // Apply Dark/Light theme class to <html>
  const effectiveSettings: UserSettings = userProfile?.settings || DEFAULT_USER_SETTINGS;
  useEffect(() => {
    const root = document.documentElement;
    if (effectiveSettings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [effectiveSettings.theme]);

  // 1. Firebase Auth state listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      if (!u) {
        setUserProfile(null);
        setProgression(null);
        setNeedsOnboarding(false);
        setMatches([]);
        setFriendships([]);
        setFriends([]);
        setIncomingFriendReqs([]);
        setOutgoingFriendReqs([]);
        setIncomingInvites([]);
        setOutgoingInvites([]);
      }
    });
    return () => unsub();
  }, []);

  // 2. User private profile listener (only when authenticated & verified)
  useEffect(() => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      setUserProfile(null);
      setNeedsOnboarding(false);
      return;
    }

    setProfileLoading(true);
    const userRef = doc(db, 'users', firebaseUser.uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          setUserProfile(snap.data() as UserPrivateProfile);
          setNeedsOnboarding(false);
        } else {
          setUserProfile(null);
          setNeedsOnboarding(true);
        }
        setProfileLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `users/${firebaseUser.uid}`, false);
        setProfileLoading(false);
      }
    );

    return () => unsub();
  }, [firebaseUser, firebaseUser?.emailVerified, emailVerifyVersion]);

  // Reset session start timestamp when user signs in/changes
  useEffect(() => {
    sessionStartMsRef.current = Date.now();
    kickHandledRef.current = false;
  }, [firebaseUser?.uid]);

  // Guard 'admin' nav & command palette for non-admins
  useEffect(() => {
    if (!isAdmin) {
      if (activeNav === 'admin') {
        setActiveNav('home');
      }
      if (isCommandBoxOpen) {
        setIsCommandBoxOpen(false);
      }
    }
  }, [isAdmin, activeNav, isCommandBoxOpen]);

  // Global Cmd+K / Ctrl+K shortcut for AdminCommandBox modal (admin only)
  useEffect(() => {
    if (!isAdmin) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandBoxOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAdmin]);

  // Real-time Kick enforcement
  useEffect(() => {
    if (!userProfile?.kickedAt || kickHandledRef.current) return;
    const kickedMs = userProfile.kickedAt.toMillis();
    if (kickedMs > sessionStartMsRef.current) {
      kickHandledRef.current = true;
      setActiveMatchId(null);
      setPassAndPlayOptions(null);
      try {
        sessionStorage.removeItem('chess_arena_active_match');
      } catch {
        // ignore
      }
      showToast(userProfile.kickReason || 'You were kicked by an admin.');
      void signOut(auth);
    }
  }, [userProfile?.kickedAt, userProfile?.kickReason, showToast]);

  // Global Announcement banner subscription
  useEffect(() => {
    if (!userProfile) {
      setAnnouncement(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'systemConfig', 'announcement'),
      (snap) => {
        if (snap.exists()) {
          setAnnouncement(snap.data() as GlobalAnnouncement);
        } else {
          setAnnouncement(null);
        }
      },
      () => {
        // Non-fatal if systemConfig/announcement is not yet created
      }
    );
    return () => unsub();
  }, [userProfile?.uid]);

  // 3. Presence management (online / in_game / offline)
  useEffect(() => {
    if (!userProfile) return;
    const status = activeMatchId ? 'in_game' : 'online';
    void updateOnlinePresence(userProfile.uid, status);

    const interval = window.setInterval(() => {
      void updateOnlinePresence(userProfile.uid, activeMatchId ? 'in_game' : 'online');
    }, 45000);

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void updateOnlinePresence(userProfile.uid, 'offline');
      } else {
        void updateOnlinePresence(userProfile.uid, activeMatchId ? 'in_game' : 'online');
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [userProfile?.uid, activeMatchId]);

  // 4. Real-time subscriptions for Progression, Matches, Friendships, Friend Requests, Match Invitations, Leaderboard Preview
  useEffect(() => {
    if (!userProfile) return;
    const uid = userProfile.uid;

    // Ensure & subscribe to userProgression (Daily Rewards, Streaks, Rush/Vision Bests)
    void ensureUserProgression(uid);
    const unsubProgression = onSnapshot(
      doc(db, 'userProgression', uid),
      (snap) => {
        if (snap.exists()) {
          setProgression(snap.data() as UserProgression);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `userProgression/${uid}`, false)
    );

    acceptedInviteIdsRef.current.clear();
    rejectedInviteIdsRef.current.clear();
    seenIncomingInviteIdsRef.current.clear();
    knownMatchIdsRef.current.clear();
    outInvInitializedRef.current = false;
    inInvInitializedRef.current = false;
    matchesInitializedRef.current = false;
    setDismissedInviteIds(new Set());

    // Matches involving current user
    const matchesQ = query(
      collection(db, 'matches'),
      where('participants', 'array-contains', uid),
      limit(200)
    );
    const unsubMatches = onSnapshot(
      matchesQ,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as ChessMatch)
          .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
        setMatches(list);

        const isInitial = !matchesInitializedRef.current;
        matchesInitializedRef.current = true;
        const nowMs = Date.now();

        for (const m of list) {
          const isKnown = knownMatchIdsRef.current.has(m.matchId);
          knownMatchIdsRef.current.add(m.matchId);

          // Apply any unapplied completed match stats automatically (e.g. if opponent finished while away)
          if (m.status === 'completed') {
            const isW = m.whiteId === uid && !m.whiteStatsApplied;
            const isB = m.blackId === uid && !m.blackStatsApplied;
            if (isW || isB) {
              void applyMatchStatsForUser(m, uid);
            }
          }

          // Auto-abort 0-move active human matches after 2 minutes (even if players left the app)
          if (m.status === 'active' && m.mode !== 'computer' && m.moveCount === 0 && m.createdAt) {
            if (nowMs - m.createdAt.toMillis() >= 122_000) {
              void abortInactiveMatch(m.matchId);
            }
          }

          // Belt-and-suspenders: if a brand-new active friend match appears after initial load,
          // ensure the inviter is automatically put into the game even if invite doc lagged.
          if (
            !isInitial &&
            !isKnown &&
            m.status === 'active' &&
            m.mode === 'friend' &&
            m.moveCount === 0 &&
            !activeMatchIdRef.current
          ) {
            setPassAndPlayOptions(null);
            setActiveMatchId(m.matchId);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matches', false)
    );

    // Friendships
    const friendshipsQ = query(
      collection(db, 'friendships'),
      where('userIds', 'array-contains', uid),
      limit(100)
    );
    const unsubFriendships = onSnapshot(
      friendshipsQ,
      (snap) => {
        setFriendships(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Friendship, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendships', false)
    );

    // Incoming Friend Requests
    const inReqQ = query(
      collection(db, 'friendRequests'),
      where('receiverId', '==', uid),
      limit(50)
    );
    const unsubInReqs = onSnapshot(
      inReqQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequest, 'id'>) }))
          .filter((r) => r.status === 'pending');
        setIncomingFriendReqs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendRequests', false)
    );

    // Outgoing Friend Requests
    const outReqQ = query(
      collection(db, 'friendRequests'),
      where('senderId', '==', uid),
      limit(50)
    );
    const unsubOutReqs = onSnapshot(
      outReqQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequest, 'id'>) }))
          .filter((r) => r.status === 'pending');
        setOutgoingFriendReqs(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'friendRequests', false)
    );

    // Incoming Match Invitations (notify + show global Accept/Decline notification)
    const inInvQ = query(
      collection(db, 'matchInvitations'),
      where('receiverId', '==', uid),
      limit(200)
    );
    const unsubInInv = onSnapshot(
      inInvQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchInvitation, 'id'>) }))
          .filter((inv) => inv.status === 'pending')
          .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setIncomingInvites(list);

        const isInitial = !inInvInitializedRef.current;
        inInvInitializedRef.current = true;
        let hasNewInvite = false;

        for (const inv of list) {
          if (!seenIncomingInviteIdsRef.current.has(inv.id)) {
            seenIncomingInviteIdsRef.current.add(inv.id);
            const ageMs = inv.createdAt ? Math.abs(Date.now() - inv.createdAt.toMillis()) : 0;
            if (!isInitial || ageMs < 120_000) {
              hasNewInvite = true;
            }
          }
        }

        if (hasNewInvite) {
          playChessSound('notify', soundEnabledRef.current);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matchInvitations', false)
    );

    // Outgoing Match Invitations (auto-open match when friend accepts!)
    const outInvQ = query(
      collection(db, 'matchInvitations'),
      where('senderId', '==', uid),
      limit(200)
    );
    const unsubOutInv = onSnapshot(
      outInvQ,
      (snap) => {
        const all = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<MatchInvitation, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));
        setOutgoingInvites(all.filter((inv) => inv.status === 'pending'));

        const isInitial = !outInvInitializedRef.current;
        outInvInitializedRef.current = true;

        for (const inv of all) {
          if (inv.status === 'accepted' && inv.matchId && !acceptedInviteIdsRef.current.has(inv.id)) {
            acceptedInviteIdsRef.current.add(inv.id);
            const ageMs = inv.updatedAt ? Math.abs(Date.now() - inv.updatedAt.toMillis()) : 0;
            if (!isInitial || ageMs < 120_000) {
              playChessSound('notify', soundEnabledRef.current);
              showToast(`@${inv.receiverUsername} accepted your challenge!`);
              setPassAndPlayOptions(null);
              setActiveMatchId(inv.matchId);
            }
          } else if (inv.status === 'rejected' && !rejectedInviteIdsRef.current.has(inv.id)) {
            rejectedInviteIdsRef.current.add(inv.id);
            if (!isInitial) {
              showToast(`@${inv.receiverUsername} declined your challenge.`);
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'matchInvitations', false)
    );

    // Leaderboard preview
    void fetchLeaderboardProfiles()
      .then((list) => {
        setLeaderboardPreview(list.sort((a, b) => b.rating - a.rating).slice(0, 5));
      })
      .catch(() => {});

    return () => {
      unsubProgression();
      unsubMatches();
      unsubFriendships();
      unsubInReqs();
      unsubOutReqs();
      unsubInInv();
      unsubOutInv();
    };
  }, [userProfile?.uid, showToast]);

  // 5. Fetch live PublicProfiles for all current friends
  useEffect(() => {
    if (!userProfile) return;
    if (friendships.length === 0) {
      setFriends([]);
      return;
    }

    const friendUids = friendships.map((f) => (f.userA === userProfile.uid ? f.userB : f.userA));
    let cancelled = false;
    Promise.all(friendUids.map((id) => fetchPublicProfile(id))).then((profiles) => {
      if (cancelled) return;
      setFriends(
        profiles
          .filter((p): p is PublicProfile => p !== null)
          .sort((a, b) => {
            const score = (s: string) => (s === 'online' ? 2 : s === 'in_game' ? 1 : 0);
            return score(b.onlineStatus) - score(a.onlineStatus) || b.rating - a.rating;
          })
      );
    });

    return () => {
      cancelled = true;
    };
  }, [friendships, userProfile?.uid]);

  // 6. Auto-join private room if ?join=ROOMCODE is present in URL
  useEffect(() => {
    if (!userProfile || handledJoinCodeRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('join');
    if (!code) return;

    handledJoinCodeRef.current = true;
    window.history.replaceState({}, '', window.location.pathname);

    void joinPrivateMatchByCode(code, userProfile)
      .then((matchId) => {
        showToast(`Joined private room ${code.toUpperCase()}!`);
        setActiveMatchId(matchId);
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Unable to join private room.');
      });
  }, [userProfile, showToast]);

  const activeMatches = useMemo(
    () => matches.filter((m) => m.status === 'active' || m.status === 'waiting'),
    [matches]
  );

  // Periodically auto-abort any 0-move active human matches that are 2+ minutes old
  useEffect(() => {
    if (!userProfile || activeMatches.length === 0) return;
    const checkInactive = () => {
      const nowMs = Date.now();
      for (const m of activeMatches) {
        if (m.status === 'active' && m.mode !== 'computer' && m.moveCount === 0 && m.createdAt) {
          if (nowMs - m.createdAt.toMillis() >= 122_000) {
            void abortInactiveMatch(m.matchId);
          }
        }
      }
    };
    checkInactive();
    const timer = window.setInterval(checkInactive, 15_000);
    return () => window.clearInterval(timer);
  }, [userProfile?.uid, activeMatches]);

  const completedMatches = useMemo(
    () => matches.filter((m) => m.status === 'completed'),
    [matches]
  );

  const handleLogout = async () => {
    if (userProfile) {
      await updateOnlinePresence(userProfile.uid, 'offline');
    }
    setActiveMatchId(null);
    setPassAndPlayOptions(null);
    await signOut(auth);
  };

  const handleAcceptInvitation = async (inv: MatchInvitation) => {
    if (!userProfile || respondingInviteId === inv.id) return;
    setRespondingInviteId(inv.id);
    try {
      const variantOpts =
        inv.variant === 'chess960'
          ? { variant: 'chess960' as const, initialFen: inv.initialFen }
          : undefined;
      const matchId = await acceptMatchInvitation(
        inv.id,
        {
          uid: inv.senderId,
          username: inv.senderUsername,
          displayName: inv.senderDisplayName,
          photoURL: inv.senderPhotoURL,
          rating: inv.senderRating,
        },
        userProfile,
        inv.senderColor,
        variantOpts
      );
      setPassAndPlayOptions(null);
      setActiveMatchId(matchId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setRespondingInviteId((curr) => (curr === inv.id ? null : curr));
    }
  };

  const handleRejectInvitation = async (invId: string) => {
    if (respondingInviteId === invId) return;
    setRespondingInviteId(invId);
    try {
      await rejectMatchInvitation(invId);
      showToast('Challenge declined.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to decline invitation.');
    } finally {
      setRespondingInviteId((curr) => (curr === invId ? null : curr));
    }
  };

  const handleQuickChallengeFriend = async (friend: PublicProfile) => {
    if (!userProfile) return;
    try {
      await sendMatchInvitation(userProfile, friend, 'random');
      showToast(`Challenge sent to @${friend.username}!`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not send challenge.');
    }
  };

  const handleUpdateSettings = async (next: UserSettings) => {
    if (!userProfile) return;
    await updateUserSettings(userProfile.uid, next);
  };

  const handleUpdateLocalPrefs = useCallback((next: LocalPlayPreferences) => {
    setLocalPrefs(next);
    saveLocalPlayPreferences(next);
  }, []);

  const handleClaimDailyReward = useCallback(async () => {
    if (!userProfile || claimingReward) return;
    setClaimingReward(true);
    try {
      const res = await claimDailyReward(userProfile.uid);
      if (res) {
        playChessSound('victory', userProfile.settings?.soundEnabled ?? true);
        showToast(`Day ${res.day} Reward claimed! +${res.xpEarned} XP · +${res.coinsEarned} Coins`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to claim daily reward.');
    } finally {
      setClaimingReward(false);
    }
  }, [userProfile, claimingReward, showToast]);

  const handleToggleSound = () => {
    if (!userProfile) return;
    void handleUpdateSettings({
      ...userProfile.settings,
      soundEnabled: !userProfile.settings.soundEnabled,
    });
  };

  const handleSelectNav = (nav: NavSection) => {
    setActiveMatchId(null);
    setPassAndPlayOptions(null);
    const resolvedNav = nav === 'admin' && !isAdmin ? 'home' : nav;
    if (resolvedNav === 'puzzles') {
      setPuzzleInitialMode('library');
    }
    setActiveNav(resolvedNav);
    if (resolvedNav === 'profile' && userProfile) {
      setViewingProfileUid(userProfile.uid);
    }
  };

  const handleViewProfile = (uid: string) => {
    setActiveMatchId(null);
    setPassAndPlayOptions(null);
    setViewingProfileUid(uid);
    setActiveNav('profile');
  };

  const handleReplayMatch = (match: ChessMatch) => {
    setActiveMatchId(null);
    setPassAndPlayOptions(null);
    setReplayMatchTarget(match);
    setActiveNav('history');
  };

  // Loading splash while Firebase Auth initializes
  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#EDECE9] dark:bg-[#302E2B] flex flex-col items-center justify-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#81B64C] shadow-[0_3px_0_#537133] flex items-center justify-center text-white">
          <Crown className="w-6 h-6 fill-current" />
        </div>
        <div className="flex items-center gap-2 text-sm text-stone-600 dark:text-[#C3C2C0] font-semibold">
          <Loader2 className="w-4 h-4 animate-spin text-[#81B64C]" />
          Loading Chess Arena...
        </div>
      </div>
    );
  }

  // Guest Instant Play (2 Players OR vs MiniMax G2 Ultra) — playable immediately without signing in
  if (passAndPlayOptions && !userProfile) {
    const guestSettings: UserSettings = {
      ...DEFAULT_USER_SETTINGS,
      soundEnabled: guestSoundEnabled,
    };
    return (
      <ChessAudioProvider enabled={guestSoundEnabled}>
        <div className="min-h-screen bg-[#EDECE9] dark:bg-[#302E2B] text-slate-900 dark:text-[#EEEDEB]">
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <PassAndPlayArena
              settings={guestSettings}
              localPrefs={localPrefs}
              options={passAndPlayOptions}
              onToggleSound={() => setGuestSoundEnabled((v) => !v)}
              onExit={() => setPassAndPlayOptions(null)}
            />
          </div>
        </div>
      </ChessAudioProvider>
    );
  }

  // Gate 1: Not signed in
  if (!firebaseUser) {
    return (
      <AuthScreen
        mode="auth"
        firebaseUser={null}
        onEmailVerifiedRefresh={async () => {}}
        onOnboardingComplete={async () => {}}
        onStartGuestBot={() =>
          setPassAndPlayOptions({
            bot: MINIMAX_H3_ULTRA,
            playerColor: 'w',
            autoFlip: false,
            showEvalBar: true,
          })
        }
        onStartPassAndPlay={() =>
          setPassAndPlayOptions({
            whiteLabel: 'White',
            blackLabel: 'Black',
            autoFlip: true,
            showEvalBar: false,
          })
        }
      />
    );
  }

  // Gate 2: Email/Password user must verify email (Google sign-in is verified automatically)
  if (!firebaseUser.emailVerified) {
    return (
      <AuthScreen
        mode="verify_email"
        firebaseUser={firebaseUser}
        onEmailVerifiedRefresh={async () => {
          const targetUser = auth.currentUser ?? firebaseUser;
          await targetUser.reload();
          setFirebaseUser(auth.currentUser ?? targetUser);
          setEmailVerifyVersion((v) => v + 1);
        }}
        onOnboardingComplete={async () => {}}
      />
    );
  }

  // Gate 3: Unique username onboarding
  if (needsOnboarding || !userProfile) {
    return (
      <AuthScreen
        mode="onboarding"
        firebaseUser={firebaseUser}
        onEmailVerifiedRefresh={async () => {}}
        onOnboardingComplete={async () => {
          setNeedsOnboarding(false);
        }}
      />
    );
  }

  // Real-time Ban enforcement
  if (userProfile.isBanned === true) {
    return (
      <div className="min-h-screen bg-[#EDECE9] dark:bg-[#302E2B] flex items-center justify-center p-4">
        <div className="cc-card rounded-2xl max-w-md w-full p-8 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-full bg-red-500/15 border border-red-500/40 flex items-center justify-center text-red-500 mx-auto">
            <Ban className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              Account Suspended
            </h1>
            <p className="text-xs font-mono text-stone-500 dark:text-[#9E9C98]">
              @{userProfile.username}
            </p>
          </div>
          <div className="cc-well rounded-xl p-4 text-xs text-stone-700 dark:text-[#C3C2C0]">
            <span className="font-bold text-red-400 block mb-1 uppercase font-mono text-[10px]">
              Reason
            </span>
            {userProfile.banReason || 'Your account has been suspended by an administrator.'}
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="w-full py-2.5 px-4 rounded-lg btn-chess-secondary text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  const firstActiveMatchId = activeMatches[0]?.matchId || null;
  const announcementKey =
    announcement?.active && announcement.message
      ? `${announcement.updatedAt?.toMillis() ?? ''}:${announcement.message}`
      : null;
  const showAnnouncement =
    Boolean(announcementKey) && announcementKey !== dismissedAnnouncementKey;

  return (
    <ChessAudioProvider enabled={effectiveSettings.soundEnabled}>
      <div className="min-h-screen bg-[#EDECE9] dark:bg-[#302E2B] text-slate-900 dark:text-[#EEEDEB]">
      <Sidebar
        user={userProfile}
        progression={progression}
        activeNav={activeNav}
        onSelectNav={handleSelectNav}
        activeMatchId={activeMatchId ? null : firstActiveMatchId}
        onResumeActiveMatch={() => firstActiveMatchId && setActiveMatchId(firstActiveMatchId)}
        pendingFriendRequestsCount={incomingFriendReqs.length}
        pendingInvitesCount={incomingInvites.length}
        isAdmin={isAdmin}
        onLogout={() => void handleLogout()}
      />

      {/* Global Live Announcement Banner */}
      {showAnnouncement && announcement && (
        <div className="lg:pl-56">
          <div className="bg-[#81B64C]/18 border-b border-[#81B64C]/40 px-4 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 max-w-[1360px] mx-auto w-full">
              <Megaphone className="w-4 h-4 text-[#81B64C] shrink-0" />
              <p className="text-xs font-semibold text-slate-900 dark:text-[#EEEDEB] truncate">
                <span className="font-mono text-[10px] uppercase font-bold text-[#81B64C] mr-2">
                  LIVE
                </span>
                {announcement.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAnnouncementKey(announcementKey)}
              aria-label="Dismiss announcement"
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 text-stone-600 dark:text-[#C3C2C0] cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="lg:pl-56 pb-20 lg:pb-0 min-h-screen">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {/* Global Non-Blocking Toast Notification */}
          {toast && (
            <div className="fixed top-4 right-4 z-50 max-w-sm bg-[#262421] dark:bg-[#81B64C] text-white px-4 py-3 rounded-lg shadow-xl text-xs font-bold">
              {toast}
            </div>
          )}

          {/* Global Incoming Match Challenge Notifications */}
          {incomingInvites.filter((inv) => !dismissedInviteIds.has(inv.id)).length > 0 && (
            <div
              className={`fixed ${toast ? 'top-16' : 'top-4'} right-4 z-50 w-80 max-w-[calc(100vw-2rem)] space-y-2.5`}
            >
              {incomingInvites
                .filter((inv) => !dismissedInviteIds.has(inv.id))
                .slice(0, 3)
                .map((inv) => {
                  const isBusy = respondingInviteId === inv.id;
                  const colorText =
                    inv.senderColor === 'white'
                      ? 'You play Black'
                      : inv.senderColor === 'black'
                      ? 'You play White'
                      : 'Random colors';
                  return (
                    <div
                      key={inv.id}
                      className="bg-white dark:bg-[#262421] border-2 border-[#81B64C] rounded-xl shadow-2xl p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlayerAvatar
                            src={inv.senderPhotoURL}
                            name={inv.senderDisplayName || inv.senderUsername}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Swords className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
                              <span className="text-[11px] font-bold uppercase tracking-wider text-[#81B64C]">
                                {inv.variant === 'chess960' ? 'Chess960 Challenge' : 'Match Challenge'}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              @{inv.senderUsername}{' '}
                              <span className="font-mono text-[11px] text-stone-500 dark:text-[#9E9C98] font-normal">
                                ({inv.senderRating})
                              </span>
                            </p>
                            <p className="text-[11px] text-stone-500 dark:text-[#9E9C98]">
                              {colorText} · Untimed
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDismissedInviteIds((prev) => {
                              const next = new Set(prev);
                              next.add(inv.id);
                              return next;
                            })
                          }
                          aria-label="Dismiss notification"
                          className="p-1 rounded hover:bg-stone-100 dark:hover:bg-[#312F2C] text-stone-400 cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleAcceptInvitation(inv)}
                          className="flex-1 py-1.5 px-3 rounded-lg btn-chess-primary text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                          Accept
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRejectInvitation(inv.id)}
                          className="flex-1 py-1.5 px-3 rounded-lg btn-chess-secondary text-xs cursor-pointer disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          {passAndPlayOptions ? (
            <PassAndPlayArena
              settings={effectiveSettings}
              localPrefs={localPrefs}
              options={passAndPlayOptions}
              onToggleSound={handleToggleSound}
              onExit={() => setPassAndPlayOptions(null)}
            />
          ) : activeMatchId ? (
            <MatchArena
              matchId={activeMatchId}
              user={userProfile}
              settings={effectiveSettings}
              localPrefs={localPrefs}
              autopilotState={autopilotState}
              onSetAutopilot={setAutopilotState}
              onMatchLoaded={setCurrentActiveMatch}
              onToggleSound={handleToggleSound}
              onExitMatch={() => {
                setActiveMatchId(null);
                setCurrentActiveMatch(null);
                setAutopilotState(null);
              }}
              onPlayAgain={() => {
                setActiveMatchId(null);
                setCurrentActiveMatch(null);
                setAutopilotState(null);
                setActiveNav('play');
              }}
            />
          ) : (
            <>
              {activeNav === 'home' && (
                <HomeDashboard
                  user={userProfile}
                  progression={progression}
                  claimingReward={claimingReward}
                  onClaimDailyReward={handleClaimDailyReward}
                  onOpenDailyPuzzle={() => {
                    setPuzzleInitialMode('daily');
                    setActiveNav('puzzles');
                  }}
                  activeMatches={activeMatches}
                  completedMatches={completedMatches}
                  friends={friends}
                  leaderboardPreview={leaderboardPreview}
                  incomingInvitations={incomingInvites}
                  onNavigate={handleSelectNav}
                  onOpenPlayTab={(t) => {
                    setPlayTab(t);
                    setActiveNav('play');
                  }}
                  onStartPassAndPlay={() =>
                    setPassAndPlayOptions({
                      whiteLabel: 'White',
                      blackLabel: 'Black',
                      autoFlip: true,
                      showEvalBar: false,
                    })
                  }
                  onOpenMatch={(id) => setActiveMatchId(id)}
                  onReplayMatch={handleReplayMatch}
                  onViewProfile={handleViewProfile}
                  onQuickChallengeFriend={(f) => void handleQuickChallengeFriend(f)}
                  onAcceptInvitation={(inv) => void handleAcceptInvitation(inv)}
                  onRejectInvitation={(id) => void handleRejectInvitation(id)}
                />
              )}

              {activeNav === 'play' && (
                <PlayHub
                  user={userProfile}
                  initialTab={playTab}
                  friends={friends}
                  incomingInvitations={incomingInvites}
                  outgoingInvitations={outgoingInvites}
                  onMatchStarted={(id) => setActiveMatchId(id)}
                  onStartPassAndPlay={(opts) => setPassAndPlayOptions(opts)}
                  onAcceptInvitation={(inv) => void handleAcceptInvitation(inv)}
                  onRejectInvitation={(id) => void handleRejectInvitation(id)}
                />
              )}

              {activeNav === 'puzzles' && (
                <PuzzlesView
                  user={userProfile}
                  settings={effectiveSettings}
                  localPrefs={localPrefs}
                  progression={progression}
                  initialMode={puzzleInitialMode}
                />
              )}

              {activeNav === 'coach' && (
                <CoachView
                  user={userProfile}
                  settings={effectiveSettings}
                  localPrefs={localPrefs}
                  progression={progression}
                  isAdmin={isAdmin}
                  autopilotState={autopilotState}
                  onSetAutopilot={setAutopilotState}
                  onRegisterCoachSession={setCoachSession}
                />
              )}

              {activeNav === 'chat' && (
                <ChatView
                  user={userProfile}
                  friends={friends}
                  onViewProfile={handleViewProfile}
                  onChallengeFriend={(f) => void handleQuickChallengeFriend(f)}
                />
              )}

              {activeNav === 'friends' && (
                <FriendsView
                  user={userProfile}
                  friends={friends}
                  incomingRequests={incomingFriendReqs}
                  outgoingRequests={outgoingFriendReqs}
                  onViewProfile={handleViewProfile}
                  onChallengeFriend={(f) => void handleQuickChallengeFriend(f)}
                />
              )}

              {activeNav === 'leaderboard' && (
                <LeaderboardView currentUid={userProfile.uid} onViewProfile={handleViewProfile} />
              )}

              {activeNav === 'history' && (
                <MatchHistoryView
                  currentUid={userProfile.uid}
                  matches={completedMatches}
                  settings={effectiveSettings}
                  localPrefs={localPrefs}
                  initialReplayMatch={replayMatchTarget}
                  onClearInitialReplay={() => setReplayMatchTarget(null)}
                  onStartNewMatch={() => setActiveNav('play')}
                />
              )}

              {activeNav === 'profile' && (
                <ProfileView
                  currentUser={userProfile}
                  progression={progression}
                  viewingUid={viewingProfileUid || userProfile.uid}
                  myCompletedMatches={completedMatches}
                  isFriend={friends.some((f) => f.uid === (viewingProfileUid || userProfile.uid))}
                  onBackToMyProfile={() => setViewingProfileUid(userProfile.uid)}
                  onReplayMatch={handleReplayMatch}
                  onChallengePlayer={(p) => void handleQuickChallengeFriend(p)}
                  onOpenSettings={() => setActiveNav('settings')}
                />
              )}

              {activeNav === 'settings' && (
                <SettingsView
                  user={userProfile}
                  settings={effectiveSettings}
                  localPrefs={localPrefs}
                  onUpdateSettings={handleUpdateSettings}
                  onUpdateLocalPrefs={handleUpdateLocalPrefs}
                  onOpenProfile={() => {
                    setViewingProfileUid(userProfile.uid);
                    setActiveNav('profile');
                  }}
                  onLogout={() => void handleLogout()}
                />
              )}

              {activeNav === 'admin' && isAdmin && (
                <AdminPanelView
                  firebaseUser={firebaseUser}
                  userProfile={userProfile}
                  progression={progression}
                  isAdmin={isAdmin}
                  activeMatchId={activeMatchId}
                  autopilotState={autopilotState}
                  onSetAutopilot={setAutopilotState}
                  onViewProfile={handleViewProfile}
                  onOpenCommandPalette={() => setIsCommandBoxOpen(true)}
                  onToast={showToast}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Subtle Floating Admin Terminal Button + Cmd/Ctrl+K Modal */}
      {isAdmin && (
        <>
          <button
            type="button"
            onClick={() => setIsCommandBoxOpen((v) => !v)}
            title="Open Admin Command Box (Cmd/Ctrl+K)"
            aria-label="Open Admin Command Box"
            className="fixed bottom-20 lg:bottom-5 right-5 z-40 flex items-center gap-2 px-3 py-2 rounded-xl bg-[#1F1E1B] border border-[#3C3A37] hover:border-[#81B64C] text-[#EEEDEB] shadow-xl font-mono text-xs transition-colors cursor-pointer"
          >
            <Terminal className="w-4 h-4 text-[#81B64C]" />
            <span className="hidden sm:inline">Console</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#2B2926] text-[10px] text-[#9E9C98]">⌘K</kbd>
          </button>

          <AdminCommandBox
            mode="modal"
            isOpen={isCommandBoxOpen}
            onClose={() => setIsCommandBoxOpen(false)}
            adminUser={{
              uid: userProfile.uid,
              email: firebaseUser.email || userProfile.email,
              username: userProfile.username || 'alex',
              isAdmin,
              role: adminRole,
            }}
            commandContext={{
              activeMatchId,
              activeMatch: currentActiveMatch,
              coachSession,
              autopilotState,
              onSetAutopilot: setAutopilotState,
            }}
          />
        </>
      )}
    </div>
    </ChessAudioProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ChessArenaApp />
    </ErrorBoundary>
  );
}
