import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Award,
  Ban,
  CheckCircle2,
  Coins,
  Flame,
  Loader2,
  Megaphone,
  RefreshCw,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Swords,
  Terminal,
  Trophy,
  UserCheck,
  UserX,
  Zap,
} from 'lucide-react';
import { getAdminRole, isAdminAccount } from '../lib/admin';
import {
  banPlayer,
  executeAdminCommand,
  getGlobalAnnouncement,
  kickPlayer,
  listActiveMatchesForAdmin,
  listAdminLogs,
  listPlayersForAdmin,
  unbanPlayer,
  type AdminActor,
} from '../lib/adminService';
import type {
  AdminAuditLog,
  ChessMatch,
  ComputerBot,
  GlobalAnnouncement,
  PublicProfile,
  UserPrivateProfile,
  UserProgression,
} from '../types/chess';
import { AdminCommandBox } from './AdminCommandBox';
import { PlayerAvatar } from './PlayerAvatar';

interface AdminPanelViewProps {
  firebaseUser: User | null;
  userProfile: UserPrivateProfile;
  progression: UserProgression | null;
  isAdmin?: boolean;
  activeMatchId?: string | null;
  autopilotState?: { enabled: boolean; engine: ComputerBot } | null;
  onSetAutopilot?: (state: { enabled: boolean; engine: ComputerBot } | null) => void;
  onViewProfile: (uid: string) => void;
  onOpenCommandPalette?: () => void;
  onToast?: (msg: string) => void;
}

type AdminTab = 'players' | 'booster' | 'matches' | 'logs';

function titleBadgeClass(badge?: string): string {
  const b = (badge || '').toUpperCase();
  if (b === 'GM') return 'cc-title-badge cc-title-gm';
  if (b === 'IM') return 'cc-title-badge cc-title-im';
  if (b === 'FM' || b === 'CM' || b === 'NM') return 'cc-title-badge cc-title-fm';
  return 'cc-title-badge cc-title-ultra';
}

export const AdminPanelView: React.FC<AdminPanelViewProps> = ({
  firebaseUser,
  userProfile,
  progression,
  isAdmin = false,
  activeMatchId,
  autopilotState,
  onSetAutopilot,
  onViewProfile,
  onOpenCommandPalette,
  onToast,
}) => {
  const adminRole = getAdminRole(firebaseUser, userProfile, isAdmin);
  const authorized = isAdminAccount(firebaseUser, userProfile, isAdmin);

  const adminActor: AdminActor = useMemo(
    () => ({
      uid: userProfile.uid,
      email: firebaseUser?.email || userProfile.email,
      username: userProfile.username || 'alex',
      isAdmin: authorized,
      role: adminRole,
    }),
    [userProfile.uid, userProfile.email, userProfile.username, firebaseUser?.email, authorized, adminRole]
  );

  const [activeTab, setActiveTab] = useState<AdminTab>('players');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Directory, matches, announcement, logs
  const [players, setPlayers] = useState<PublicProfile[]>([]);
  const [playerSearch, setPlayerSearch] = useState('');
  const [inspectedPlayer, setInspectedPlayer] = useState<PublicProfile | null>(null);

  const [activeMatches, setActiveMatches] = useState<ChessMatch[]>([]);
  const [announcement, setAnnouncement] = useState<GlobalAnnouncement | null>(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');

  const [logs, setLogs] = useState<AdminAuditLog[]>([]);

  // Booster custom inputs
  const [customElo, setCustomElo] = useState('');
  const [customCheckmates, setCustomCheckmates] = useState('');

  const notify = useCallback(
    (ok: boolean, text: string) => {
      setActionFeedback({ ok, text });
      onToast?.(text);
    },
    [onToast]
  );

  const refreshAll = useCallback(async () => {
    if (!authorized) return;
    setLoading(true);
    try {
      const [pList, mList, lList, ann] = await Promise.all([
        listPlayersForAdmin(50),
        listActiveMatchesForAdmin(25),
        listAdminLogs(40),
        getGlobalAnnouncement(),
      ]);
      setPlayers(pList);
      setActiveMatches(mList);
      setLogs(lList);
      setAnnouncement(ann);
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [authorized, notify]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const filteredPlayers = useMemo(() => {
    const q = playerSearch.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        p.uid.toLowerCase().includes(q)
    );
  }, [players, playerSearch]);

  if (!authorized) {
    return (
      <div className="cc-card rounded-xl p-8 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
          Admin Access Required
        </h2>
        <p className="text-sm text-stone-600 dark:text-[#9E9C98] mt-1">
          This area is restricted to the verified ChessArena administrator account.
        </p>
      </div>
    );
  }

  const runQuickCommand = async (key: string, cmd: string) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      const res = await executeAdminCommand(cmd, adminActor);
      notify(res.ok, res.message);
      await refreshAll();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleBanToggle = async (target: PublicProfile) => {
    if (busyKey || target.uid === userProfile.uid) return;
    if (!target.isBanned && adminRole !== 'super_admin') {
      notify(false, 'Only Super Admin (src.polygot@gmail.com) can ban players.');
      return;
    }
    setBusyKey(`ban:${target.uid}`);
    try {
      if (target.isBanned) {
        await unbanPlayer(target.uid, userProfile.uid);
        notify(true, `Unbanned @${target.username}`);
      } else {
        const reason =
          window.prompt(`Ban reason for @${target.username}:`, 'Violation of Fair Play Policy') ??
          '';
        if (!reason.trim()) {
          setBusyKey(null);
          return;
        }
        await banPlayer(target.uid, reason, userProfile.uid);
        notify(true, `Banned @${target.username}: ${reason}`);
      }
      await refreshAll();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Ban operation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleKick = async (target: PublicProfile) => {
    if (busyKey || target.uid === userProfile.uid) return;
    const reason =
      window.prompt(`Kick reason for @${target.username}:`, 'Disconnected by administrator') ?? '';
    if (!reason.trim()) return;
    setBusyKey(`kick:${target.uid}`);
    try {
      await kickPlayer(target.uid, reason, userProfile.uid);
      notify(true, `Kicked @${target.username}: ${reason}`);
      await refreshAll();
    } catch (err) {
      notify(false, err instanceof Error ? err.message : 'Kick operation failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleInspect = async (target: PublicProfile) => {
    setInspectedPlayer(target);
    await runQuickCommand(`inspect:${target.uid}`, `/inspect ${target.uid}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Admin Control Panel
            </h1>
            <span className="cc-title-badge cc-title-ultra">ALEX · ADMIN</span>
          </div>
          <p className="text-sm text-stone-600 dark:text-[#9E9C98] mt-0.5">
            Command console, player moderation, stat booster, live matches &amp; global broadcasts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {onOpenCommandPalette && (
            <button
              type="button"
              onClick={onOpenCommandPalette}
              className="px-3 py-2 rounded-lg btn-chess-secondary text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5 text-[#81B64C]" />
              <span>Command Palette</span>
              <kbd className="px-1.5 py-0.5 rounded bg-black/15 dark:bg-black/30 font-mono text-[10px]">
                ⌘K
              </kbd>
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshAll()}
            disabled={loading}
            className="px-3 py-2 rounded-lg btn-chess-secondary text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Embedded Cool Admin Command Box */}
      <AdminCommandBox
        mode="embedded"
        adminUser={adminActor}
        commandContext={{
          activeMatchId,
          autopilotState,
          onSetAutopilot,
        }}
        onCommandExecuted={() => void refreshAll()}
      />

      {actionFeedback && (
        <div
          className={`px-4 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 ${
            actionFeedback.ok
              ? 'bg-[#81B64C]/15 border-[#81B64C]/40 text-[#81B64C]'
              : 'bg-red-500/15 border-red-500/40 text-red-400'
          }`}
        >
          <span>{actionFeedback.text}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-[11px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: 'players', label: `Player Directory (${players.length})`, icon: UserCheck },
            { id: 'booster', label: 'Alex Stat Booster', icon: Sparkles },
            { id: 'matches', label: `Live Matches & Broadcasts (${activeMatches.length})`, icon: Swords },
            { id: 'logs', label: `Audit Log (${logs.length})`, icon: ScrollText },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'btn-chess-primary'
                  : 'cc-card text-stone-600 dark:text-[#C3C2C0] hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PLAYER DIRECTORY */}
      {activeTab === 'players' && (
        <div className="cc-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#DFDDD8] dark:border-[#3C3A37] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={playerSearch}
                onChange={(e) => setPlayerSearch(e.target.value)}
                placeholder="Search by username, display name, or UID..."
                className="w-full pl-9 pr-3 py-2 rounded-lg cc-well text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#81B64C]/50"
              />
            </div>
            <span className="font-mono text-xs text-stone-500 dark:text-[#9E9C98]">
              Showing {filteredPlayers.length} of {players.length} players
            </span>
          </div>

          {inspectedPlayer && (
            <div className="p-4 bg-[#1F1E1B] border-b border-[#3C3A37] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-mono font-bold text-[#81B64C]">
                  INSPECT · @{inspectedPlayer.username} ({inspectedPlayer.uid})
                </div>
                <div className="font-mono text-[#C3C2C0]">
                  Elo: {inspectedPlayer.rating} · W/L/D: {inspectedPlayer.wins}/
                  {inspectedPlayer.losses}/{inspectedPlayer.draws} · Checkmates:{' '}
                  {inspectedPlayer.checkmates ?? 0} · Puzzles: {inspectedPlayer.puzzlesSolved} ·
                  Status: {inspectedPlayer.onlineStatus}
                  {inspectedPlayer.isBanned
                    ? ` · BANNED (${inspectedPlayer.banReason || 'no reason'})`
                    : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onViewProfile(inspectedPlayer.uid)}
                  className="px-2.5 py-1 rounded bg-[#2B2926] border border-[#3C3A37] text-[#EEEDEB] hover:border-[#81B64C] cursor-pointer"
                >
                  Open Profile
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedPlayer(null)}
                  className="px-2.5 py-1 rounded bg-[#2B2926] text-[#9E9C98] hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-100 dark:bg-[#1F1E1B] text-stone-500 dark:text-[#9E9C98] font-mono uppercase text-[11px]">
                <tr>
                  <th className="px-4 py-3">Player</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Elo</th>
                  <th className="px-3 py-3">W / L / D</th>
                  <th className="px-3 py-3">Checkmates</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFDDD8] dark:divide-[#353330]">
                {filteredPlayers.map((p) => {
                  const isSelf = p.uid === userProfile.uid;
                  return (
                    <tr
                      key={p.uid}
                      className="hover:bg-stone-50 dark:hover:bg-[#2B2926]/70 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <PlayerAvatar
                            src={p.photoURL}
                            name={p.displayName}
                            size="xs"
                            status={p.onlineStatus}
                            showStatusDot
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 dark:text-white truncate">
                                {p.username}
                              </span>
                              {p.titleBadge && (
                                <span className={titleBadgeClass(p.titleBadge)}>
                                  {p.titleBadge}
                                </span>
                              )}
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-[#81B64C]/20 text-[#81B64C] font-mono text-[10px] font-bold">
                                  YOU
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-stone-500 dark:text-[#8E8B85] truncate">
                              {p.uid}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        {p.isBanned ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/15 text-red-400 font-mono text-[10px] font-bold">
                            <Ban className="w-3 h-3" />
                            BANNED
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-stone-200/70 dark:bg-[#1F1E1B] text-stone-700 dark:text-[#C3C2C0] font-mono text-[10px]">
                            {p.onlineStatus}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {p.rating}
                      </td>

                      <td className="px-3 py-3 font-mono text-stone-600 dark:text-[#C3C2C0] tabular-nums">
                        {p.wins}/{p.losses}/{p.draws}
                      </td>

                      <td className="px-3 py-3 font-mono font-semibold text-[#81B64C] tabular-nums">
                        {p.checkmates ?? 0}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              void runQuickCommand(`elo:${p.uid}`, `/elo ${p.uid} +100`)
                            }
                            className="px-2 py-1 rounded bg-[#81B64C]/15 hover:bg-[#81B64C]/25 text-[#81B64C] font-mono text-[11px] font-bold cursor-pointer"
                          >
                            +100 ELO
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              void runQuickCommand(`cm:${p.uid}`, `/checkmate ${p.uid} +1`)
                            }
                            className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 font-mono text-[11px] font-bold cursor-pointer"
                          >
                            +1 Checkmate
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => void handleInspect(p)}
                            className="px-2 py-1 rounded bg-stone-200 dark:bg-[#312F2C] hover:bg-stone-300 dark:hover:bg-[#3C3A37] text-slate-800 dark:text-[#EEEDEB] font-mono text-[11px] cursor-pointer"
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null || isSelf}
                            onClick={() => void handleKick(p)}
                            className="px-2 py-1 rounded bg-orange-500/15 hover:bg-orange-500/25 disabled:opacity-40 text-orange-400 font-mono text-[11px] font-bold cursor-pointer"
                          >
                            Kick
                          </button>
                          <button
                            type="button"
                            disabled={busyKey !== null || isSelf}
                            onClick={() => void handleBanToggle(p)}
                            className={`px-2 py-1 rounded font-mono text-[11px] font-bold disabled:opacity-40 cursor-pointer ${
                              p.isBanned
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400'
                                : 'bg-red-500/15 hover:bg-red-500/25 text-red-400'
                            }`}
                          >
                            {p.isBanned ? 'Unban' : 'Ban'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredPlayers.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-stone-500 dark:text-[#9E9C98]">
                      No players matched your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ALEX STAT BOOSTER */}
      {activeTab === 'booster' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Live Stats Overview */}
          <div className="cc-card rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#81B64C]" />
                <span>Alex Live Stats ({userProfile.username})</span>
              </h2>
              {userProfile.titleBadge && (
                <span className={titleBadgeClass(userProfile.titleBadge)}>
                  {userProfile.titleBadge}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Elo Rating', value: userProfile.rating, icon: Zap },
                { label: 'Checkmates', value: userProfile.checkmates ?? 0, icon: Swords },
                { label: 'Wins', value: userProfile.wins, icon: CheckCircle2 },
                { label: 'Puzzle Rating', value: userProfile.puzzleRating, icon: Award },
                { label: 'Arena XP', value: progression?.xp ?? 0, icon: Sparkles },
                { label: 'Coins', value: progression?.coins ?? 0, icon: Coins },
                { label: 'Streak', value: `${progression?.currentStreak ?? 0}d`, icon: Flame },
                { label: 'Puzzles', value: userProfile.puzzlesSolved, icon: Activity },
              ].map((stat) => {
                const Icon = stat.icon;
                return (
                  <div key={stat.label} className="cc-well rounded-lg p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-[#9E9C98]">
                      <Icon className="w-3.5 h-3.5 text-[#81B64C]" />
                      <span>{stat.label}</span>
                    </div>
                    <div className="font-mono text-lg font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {stat.value}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Custom Set ELO & Checkmates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customElo}
                  onChange={(e) => setCustomElo(e.target.value)}
                  placeholder="Set Elo (e.g. 2400)"
                  className="flex-1 px-3 py-2 rounded-lg cc-well font-mono text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!customElo.trim() || busyKey !== null}
                  onClick={() => void runQuickCommand('customElo', `/elo self ${customElo.trim()}`)}
                  className="px-3 py-2 rounded-lg btn-chess-primary text-xs cursor-pointer"
                >
                  Set Elo
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={customCheckmates}
                  onChange={(e) => setCustomCheckmates(e.target.value)}
                  placeholder="Set Checkmates (e.g. 50)"
                  className="flex-1 px-3 py-2 rounded-lg cc-well font-mono text-xs text-slate-900 dark:text-white focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!customCheckmates.trim() || busyKey !== null}
                  onClick={() =>
                    void runQuickCommand(
                      'customCm',
                      `/checkmate self ${customCheckmates.trim()}`
                    )
                  }
                  className="px-3 py-2 rounded-lg btn-chess-primary text-xs cursor-pointer"
                >
                  Set CM
                </button>
              </div>
            </div>
          </div>

          {/* Quick Boost Controls */}
          <div className="cc-card rounded-xl p-5 space-y-4">
            <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
              One-Click Stat Boosters
            </h2>

            <div className="space-y-3 text-xs">
              {[
                {
                  label: 'ELO Rating',
                  buttons: [
                    { text: '+25', cmd: '/elo self +25' },
                    { text: '+100', cmd: '/elo self +100' },
                    { text: '+250', cmd: '/elo self +250' },
                    { text: '-25', cmd: '/elo self -25' },
                  ],
                },
                {
                  label: 'Checkmates',
                  buttons: [
                    { text: '+1', cmd: '/checkmate self +1' },
                    { text: '+5', cmd: '/checkmate self +5' },
                    { text: '+25', cmd: '/checkmate self +25' },
                  ],
                },
                {
                  label: 'Wins',
                  buttons: [
                    { text: '+1 Win', cmd: '/wins self +1' },
                    { text: '+5 Wins', cmd: '/wins self +5' },
                    { text: '+10 Wins', cmd: '/wins self +10' },
                  ],
                },
                {
                  label: 'XP & Coins',
                  buttons: [
                    { text: '+500 XP', cmd: '/xp self +500' },
                    { text: '+5000 XP', cmd: '/xp self +5000' },
                    { text: '+250 Coins', cmd: '/coins self +250' },
                    { text: '+2000 Coins', cmd: '/coins self +2000' },
                  ],
                },
                {
                  label: 'Puzzle Rating & Streak',
                  buttons: [
                    { text: '+50 Puzzle Elo', cmd: '/puzzlerating self +50' },
                    { text: '+150 Puzzle Elo', cmd: '/puzzlerating self +150' },
                    { text: '+7d Streak', cmd: '/streak self +7' },
                    { text: '30d Streak', cmd: '/streak self 30' },
                  ],
                },
              ].map((group) => (
                <div
                  key={group.label}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2.5 border-b border-[#DFDDD8] dark:border-[#353330] last:border-b-0 last:pb-0"
                >
                  <span className="font-bold text-stone-700 dark:text-[#C3C2C0]">
                    {group.label}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {group.buttons.map((b) => (
                      <button
                        key={b.cmd}
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void runQuickCommand(b.cmd, b.cmd)}
                        className="px-2.5 py-1.5 rounded-md btn-chess-secondary font-mono text-[11px] cursor-pointer"
                      >
                        {b.text}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {/* Title Badge Selector */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                <span className="font-bold text-stone-700 dark:text-[#C3C2C0]">Title Badge</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['GM', 'IM', 'FM', 'NM', 'CM', 'ADMIN', 'NONE'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void runQuickCommand(`title:${t}`, `/title self ${t}`)}
                      className="px-2.5 py-1 rounded bg-[#1F1E1B] border border-[#3C3A37] hover:border-[#81B64C] font-mono text-[11px] font-bold text-[#EEEDEB] cursor-pointer"
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE MATCHES & BROADCASTS */}
      {activeTab === 'matches' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Active Matches List */}
          <div className="lg:col-span-2 cc-card rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#DFDDD8] dark:border-[#3C3A37] flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Swords className="w-4 h-4 text-[#81B64C]" />
                <span>Active &amp; Waiting Matches ({activeMatches.length})</span>
              </h2>
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void runQuickCommand('clearqueue', '/clearqueue')}
                className="px-2.5 py-1.5 rounded-md btn-chess-secondary font-mono text-[11px] cursor-pointer"
              >
                Clear Queue
              </button>
            </div>

            <div className="divide-y divide-[#DFDDD8] dark:divide-[#353330]">
              {activeMatches.map((m) => (
                <div
                  key={m.matchId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {m.whiteUsername} ({m.whiteRating})
                      </span>
                      <span className="text-stone-400">vs</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {m.blackUsername || 'Waiting...'} ({m.blackRating || '—'})
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[#81B64C]/15 text-[#81B64C] font-mono text-[10px] uppercase">
                        {m.status}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-stone-500 dark:text-[#9E9C98] truncate">
                      ID: {m.matchId} · Room: {m.roomCode || '—'} · Moves: {m.moveCount}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runQuickCommand(`endw:${m.matchId}`, `/endmatch ${m.matchId} white`)
                      }
                      className="px-2.5 py-1 rounded bg-[#2B2926] border border-[#3C3A37] text-[#EEEDEB] hover:border-[#81B64C] font-mono text-[11px] cursor-pointer"
                    >
                      Force White
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runQuickCommand(`endb:${m.matchId}`, `/endmatch ${m.matchId} black`)
                      }
                      className="px-2.5 py-1 rounded bg-[#2B2926] border border-[#3C3A37] text-[#EEEDEB] hover:border-[#81B64C] font-mono text-[11px] cursor-pointer"
                    >
                      Force Black
                    </button>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runQuickCommand(
                          `abandon:${m.matchId}`,
                          `/endmatch ${m.matchId} abandon`
                        )
                      }
                      className="px-2.5 py-1 rounded bg-red-500/15 hover:bg-red-500/25 text-red-400 font-mono text-[11px] font-bold cursor-pointer"
                    >
                      Abandon
                    </button>
                  </div>
                </div>
              ))}
              {activeMatches.length === 0 && (
                <div className="p-8 text-center text-xs text-stone-500 dark:text-[#9E9C98]">
                  No active or waiting matches right now.
                </div>
              )}
            </div>
          </div>

          {/* Global Live Announcement Composer */}
          <div className="cc-card rounded-xl p-5 space-y-4">
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-4 h-4 text-[#81B64C]" />
              <span>Global Live Announcement</span>
            </h2>

            {announcement?.active && announcement.message ? (
              <div className="p-3 rounded-lg bg-[#81B64C]/15 border border-[#81B64C]/40 text-xs space-y-1">
                <div className="font-mono text-[10px] uppercase text-[#81B64C] font-bold">
                  Currently Broadcasting
                </div>
                <p className="text-slate-900 dark:text-white font-semibold">
                  {announcement.message}
                </p>
              </div>
            ) : (
              <div className="p-3 rounded-lg cc-well text-xs text-stone-500 dark:text-[#9E9C98]">
                No active global announcement.
              </div>
            )}

            <textarea
              rows={3}
              value={announcementDraft}
              onChange={(e) => setAnnouncementDraft(e.target.value)}
              placeholder="Broadcast a live message to all online players..."
              className="w-full p-3 rounded-lg cc-well text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#81B64C]/50 resize-none"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!announcementDraft.trim() || busyKey !== null}
                onClick={() => {
                  const msg = announcementDraft.trim();
                  setAnnouncementDraft('');
                  void runQuickCommand('announce', `/announce ${msg}`);
                }}
                className="flex-1 py-2 px-3 rounded-lg btn-chess-primary text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {busyKey === 'announce' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Megaphone className="w-3.5 h-3.5" />
                )}
                <span>Publish Banner</span>
              </button>
              <button
                type="button"
                disabled={busyKey !== null || !announcement?.active}
                onClick={() => void runQuickCommand('announceClear', '/announce clear')}
                className="py-2 px-3 rounded-lg btn-chess-secondary text-xs cursor-pointer"
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT LOG */}
      {activeTab === 'logs' && (
        <div className="cc-card rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#DFDDD8] dark:border-[#3C3A37] flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#81B64C]" />
              <span>Recent Admin Audit Log</span>
            </h2>
            <span className="font-mono text-xs text-stone-500 dark:text-[#9E9C98]">
              Last {logs.length} entries
            </span>
          </div>

          <div className="divide-y divide-[#DFDDD8] dark:divide-[#353330]">
            {logs.map((log) => (
              <div
                key={log.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                        log.ok
                          ? 'bg-[#81B64C]/15 text-[#81B64C]'
                          : 'bg-red-500/15 text-red-400'
                      }`}
                    >
                      {log.ok ? 'OK' : 'ERR'}
                    </span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {log.rawInput}
                    </span>
                  </div>
                  <div className="text-stone-600 dark:text-[#C3C2C0]">{log.summary}</div>
                </div>
                <div className="font-mono text-[11px] text-stone-500 dark:text-[#9E9C98] shrink-0">
                  {log.createdAt ? log.createdAt.toDate().toLocaleString() : 'Just now'}
                </div>
              </div>
            ))}
            {logs.length === 0 && (
              <div className="p-8 text-center text-xs text-stone-500 dark:text-[#9E9C98] flex flex-col items-center gap-2">
                <UserX className="w-5 h-5 opacity-50" />
                <span>No admin audit logs recorded yet.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
