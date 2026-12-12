import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { User } from 'firebase/auth';
import { terminate } from 'firebase/firestore';

import {
  ADMIN_EMAIL,
  ADMIN_IN_GAME_NAME,
  canRoleExecuteCommand,
  getAdminRole,
  isAdminAccount,
  isSuperAdminAccount,
} from '../src/lib/admin';
import {
  ADMIN_COMMANDS,
  executeAdminCommand,
  parseAdminCommandInput,
  parseNumericAdjustment,
  type AdminActor,
} from '../src/lib/adminService';
import { db } from '../src/lib/firebase';
import { computeG2BestMove } from '../src/lib/minimaxG2Engine';
import { computeH2BestMove } from '../src/lib/minimaxH2Engine';
import {
  AUTOPILOT_MINIMAX_G2_ULTRA,
  AUTOPILOT_MINIMAX_H2_PRO,
  AUTOPILOT_MINIMAX_H3_ULTRA,
} from '../src/lib/autopilotEngines';
import {
  COMPUTER_BOTS,
  MINIMAX_H3_ULTRA,
  UPCOMING_H3_MODELS,
} from '../src/lib/chessEngine';
import { computeH3BestMoveWasm } from '../src/lib/minimaxH3Wasm';
import { AdminCommandBox } from '../src/components/AdminCommandBox';
import { AdminPanelView } from '../src/components/AdminPanelView';
import { Sidebar } from '../src/components/Sidebar';
import type { UserPrivateProfile } from '../src/types/chess';

after(async () => {
  await terminate(db);
});

function makeMockUser(overrides: Partial<User> = {}): User {
  return {
    uid: 'admin_uid_1',
    email: ADMIN_EMAIL,
    emailVerified: true,
    isAnonymous: false,
    providerData: [],
    metadata: {},
    refreshToken: '',
    tenantId: null,
    delete: async () => {},
    getIdToken: async () => 'token',
    getIdTokenResult: async () => ({} as never),
    reload: async () => {},
    toJSON: () => ({}),
    displayName: 'Alex',
    phoneNumber: null,
    photoURL: null,
    providerId: 'firebase',
    ...overrides,
  } as User;
}

function makeMockProfile(overrides: Partial<UserPrivateProfile> = {}): UserPrivateProfile {
  return {
    uid: 'admin_uid_1',
    username: ADMIN_IN_GAME_NAME,
    usernameLower: ADMIN_IN_GAME_NAME,
    displayName: 'Alex',
    email: ADMIN_EMAIL,
    photoURL: '',
    rating: 1500,
    gamesPlayed: 10,
    wins: 7,
    losses: 2,
    draws: 1,
    checkmates: 4,
    puzzlesSolved: 25,
    puzzleRating: 1600,
    solvedPuzzleIds: [],
    settings: {
      theme: 'dark',
      soundEnabled: true,
      boardTheme: 'walnut',
      pieceStyle: 'neo',
      animationsEnabled: true,
    },
    onlineStatus: 'online',
    lastSeen: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

const ADMIN_ACTOR: AdminActor = {
  uid: 'admin_uid_1',
  email: ADMIN_EMAIL,
  username: ADMIN_IN_GAME_NAME,
};

describe('Admin Authorization (isAdminAccount)', () => {
  it('returns true for verified src.polygot@gmail.com', () => {
    const user = makeMockUser();
    const profile = makeMockProfile();
    assert.equal(isAdminAccount(user, profile), true);
  });

  it('returns true for case-insensitive and whitespace-padded email', () => {
    const user = makeMockUser({ email: '  SRC.POLYGOT@GMAIL.COM  ', emailVerified: true });
    const profile = makeMockProfile({ email: 'Src.Polygot@Gmail.com' });
    assert.equal(isAdminAccount(user, profile), true);
  });

  it('returns false when emailVerified is false', () => {
    const user = makeMockUser({ emailVerified: false });
    const profile = makeMockProfile();
    assert.equal(isAdminAccount(user, profile), false);
  });

  it('returns false for null user', () => {
    assert.equal(isAdminAccount(null, makeMockProfile()), false);
  });

  it('returns false for non-admin user even if in-game username is alex', () => {
    const user = makeMockUser({ email: 'someone.else@gmail.com', emailVerified: true });
    const profile = makeMockProfile({ username: 'alex', usernameLower: 'alex', email: 'someone.else@gmail.com' });
    assert.equal(isAdminAccount(user, profile), false);
  });

  it('returns false when userProfile.email mismatches ADMIN_EMAIL', () => {
    const user = makeMockUser({ email: ADMIN_EMAIL, emailVerified: true });
    const profile = makeMockProfile({ email: 'spoofed@example.com' });
    assert.equal(isAdminAccount(user, profile), false);
  });
});

describe('ADMIN_COMMANDS Registry', () => {
  const REQUIRED_COMMANDS = [
    'elo',
    'checkmate',
    'ban',
    'unban',
    'kick',
    'wins',
    'losses',
    'draws',
    'xp',
    'coins',
    'puzzles',
    'puzzlerating',
    'streak',
    'title',
    'resetstats',
    'endmatch',
    'clearqueue',
    'announce',
    'inspect',
    'autopilot',
    'help',
  ];

  it('registers at least 21 admin commands', () => {
    assert.ok(ADMIN_COMMANDS.length >= 21, `Expected >= 21 commands, got ${ADMIN_COMMANDS.length}`);
  });

  it('contains all 21 required commands with valid metadata', () => {
    const names = new Set(ADMIN_COMMANDS.map((c) => c.name));
    for (const cmd of REQUIRED_COMMANDS) {
      assert.ok(names.has(cmd), `Missing required command: ${cmd}`);
    }
    for (const def of ADMIN_COMMANDS) {
      assert.ok(def.name.length > 0);
      assert.ok(def.syntax.startsWith('/'));
      assert.ok(def.description.length > 0);
      assert.ok(def.examples.length > 0);
    }
  });
});

describe('Command & Numeric Parsing', () => {
  it('parses /ELO and /checkmate case-insensitively', () => {
    const elo = parseAdminCommandInput('/ELO self +100');
    assert.deepEqual(elo, {
      command: 'elo',
      args: ['self', '+100'],
      rawInput: '/ELO self +100',
    });

    const cm = parseAdminCommandInput('/checkmate alex 42');
    assert.deepEqual(cm, {
      command: 'checkmate',
      args: ['alex', '42'],
      rawInput: '/checkmate alex 42',
    });
  });

  it('preserves multi-word reasons in /ban and /announce', () => {
    const ban = parseAdminCommandInput('/ban cheater99 "Engine abuse" detected');
    assert.ok(ban);
    assert.equal(ban.command, 'ban');
    assert.equal(ban.args[0], 'cheater99');
    assert.equal(ban.args.slice(1).join(' '), '"Engine abuse" detected');

    const announce = parseAdminCommandInput('/announce Tournament starts in 10 minutes!');
    assert.ok(announce);
    assert.equal(announce.command, 'announce');
    assert.equal(announce.args.join(' '), 'Tournament starts in 10 minutes!');
  });

  it('returns null for empty or slash-only input', () => {
    assert.equal(parseAdminCommandInput(''), null);
    assert.equal(parseAdminCommandInput('   '), null);
    assert.equal(parseAdminCommandInput('/'), null);
    assert.equal(parseAdminCommandInput('  /   '), null);
  });

  it('adjusts numbers with +delta, -delta, absolute values, and clamps to [min, max]', () => {
    assert.equal(parseNumericAdjustment('+100', 1200, 100, 3500), 1300);
    assert.equal(parseNumericAdjustment('-25', 1200, 100, 3500), 1175);
    assert.equal(parseNumericAdjustment('2400', 1200, 100, 3500), 2400);
    assert.equal(parseNumericAdjustment('+5000', 1200, 100, 3500), 3500);
    assert.equal(parseNumericAdjustment('-5000', 1200, 100, 3500), 100);
    assert.equal(parseNumericAdjustment('0', 1200, 100, 3500), 100);
  });

  it('throws on invalid numeric adjustment tokens', () => {
    assert.throws(() => parseNumericAdjustment('abc', 1200, 100, 3500));
    assert.throws(() => parseNumericAdjustment('12.5', 1200, 100, 3500));
    assert.throws(() => parseNumericAdjustment('', 1200, 100, 3500));
  });
});

describe('executeAdminCommand', () => {
  it('executes /help and returns all 27 commands', async () => {
    const res = await executeAdminCommand('/help', ADMIN_ACTOR);
    assert.equal(res.ok, true);
    assert.equal(res.command, 'help');
    assert.ok(res.message.includes('27'));
    assert.ok(Array.isArray(res.details) && res.details.length >= 27);
  });

  it('executes /help elo for a specific command', async () => {
    const res = await executeAdminCommand('/help elo', ADMIN_ACTOR);
    assert.equal(res.ok, true);
    assert.equal(res.command, 'help');
    assert.ok(res.message.includes('/elo'));
    assert.ok(res.details && res.details.length > 0);
  });

  it('executes /help autopilot for autopilot command', async () => {
    const res = await executeAdminCommand('/help autopilot', ADMIN_ACTOR);
    assert.equal(res.ok, true);
    assert.equal(res.command, 'help');
    assert.ok(res.message.includes('/autopilot'));
    assert.ok(res.details && res.details.length > 0);
  });

  it('requires active match when running /autopilot without match context', async () => {
    const res = await executeAdminCommand('/autopilot', ADMIN_ACTOR);
    assert.equal(res.ok, false);
    assert.ok(res.message.includes('active match'));
  });

  it('rejects /autopilot for non-admin accounts', async () => {
    const nonAdmin = {
      uid: 'user_123',
      email: 'regular@example.com',
      username: 'alex',
      displayName: 'Alex Fake',
    };
    const res = await executeAdminCommand('/autopilot', nonAdmin, { activeMatchId: 'match_1' });
    assert.equal(res.ok, false);
    assert.ok(res.message.includes('Unauthorized'));
  });

  it('activates /autopilot with specific engine when in active match', async () => {
    let state: any = null;
    const res = await executeAdminCommand('/autopilot stockfish', ADMIN_ACTOR, {
      activeMatchId: 'match_abc',
      onSetAutopilot: (s) => {
        state = s;
      },
    });
    assert.equal(res.ok, true);
    assert.ok(res.message.includes('Stockfish'));
    assert.ok(state && state.enabled === true);
    assert.equal(state.engine.name, 'Stockfish 19');
  });

  it('activates /autopilot with random engine when no engine specified', async () => {
    let state: any = null;
    const res = await executeAdminCommand('/autopilot', ADMIN_ACTOR, {
      activeMatchId: 'match_abc',
      onSetAutopilot: (s) => {
        state = s;
      },
    });
    assert.equal(res.ok, true);
    assert.ok(state && state.enabled === true);
    assert.ok(state.engine && typeof state.engine.name === 'string');
  });

  it('disables /autopilot when off is passed', async () => {
    let state: any = { enabled: true };
    const res = await executeAdminCommand('/autopilot off', ADMIN_ACTOR, {
      activeMatchId: 'match_abc',
      autopilotState: state,
      onSetAutopilot: (s) => {
        state = s;
      },
    });
    assert.equal(res.ok, true);
    assert.ok(res.message.includes('disengaged'));
    assert.equal(state, null);
  });

  it('requires active match for /checkmate, /win, /draw, and /lose', async () => {
    for (const cmd of ['/checkmate', '/win', '/draw', '/lose']) {
      const res = await executeAdminCommand(cmd, ADMIN_ACTOR);
      assert.equal(res.ok, false, `Expected ${cmd} to fail outside a match`);
      assert.ok(res.message.includes('active match'));
    }
  });

  it('rejects /checkmate, /win, /draw, and /lose for non-admin users', async () => {
    const nonAdmin = {
      uid: 'user_123',
      email: 'regular@example.com',
      username: 'jason',
    };
    for (const cmd of ['/checkmate', '/win', '/draw', '/lose']) {
      const res = await executeAdminCommand(cmd, nonAdmin, { activeMatchId: 'match_1' });
      assert.equal(res.ok, false);
      assert.ok(res.message.includes('Unauthorized'));
    }
  });

  it('executes /checkmate, /win, /draw, and /lose in an active match for Admin', async () => {
    const activeMatch = {
      matchId: 'match_test_1',
      mode: 'online',
      status: 'active',
      whiteId: ADMIN_ACTOR.uid,
      whiteUsername: 'alex',
      whiteRating: 1500,
      blackId: 'opp_1',
      blackUsername: 'opponent',
      blackRating: 1500,
    } as any;

    const cmRes = await executeAdminCommand('/checkmate', ADMIN_ACTOR, { activeMatch });
    assert.equal(cmRes.ok, true);
    assert.ok(cmRes.message.includes('Checkmate'));

    const winRes = await executeAdminCommand('/win', ADMIN_ACTOR, { activeMatch });
    assert.equal(winRes.ok, true);
    assert.ok(winRes.message.includes('1-0'));

    const drawRes = await executeAdminCommand('/draw', ADMIN_ACTOR, { activeMatch });
    assert.equal(drawRes.ok, true);
    assert.ok(drawRes.message.includes('Draw'));

    const loseRes = await executeAdminCommand('/lose', ADMIN_ACTOR, { activeMatch });
    assert.equal(loseRes.ok, true);
    assert.ok(loseRes.message.includes('0-1'));
  });

  it('rejects /op, /admin, and /unadmin for non-admin accounts', async () => {
    const nonAdmin = {
      uid: 'user_123',
      email: 'regular@example.com',
      username: 'jason',
    };
    const r0 = await executeAdminCommand('/op jason', nonAdmin);
    assert.equal(r0.ok, false);
    assert.ok(r0.message.includes('Unauthorized'));

    const r1 = await executeAdminCommand('/admin @someone', nonAdmin);
    assert.equal(r1.ok, false);
    assert.ok(r1.message.includes('Unauthorized'));

    const r2 = await executeAdminCommand('/unadmin @someone', nonAdmin);
    assert.equal(r2.ok, false);
    assert.ok(r2.message.includes('Unauthorized'));
  });

  it('grants Super Admin role to src.polygot@gmail.com and Normal Admin role to promoted admins', () => {
    const superUser = makeMockUser({ uid: 'super_uid', email: ADMIN_EMAIL, emailVerified: true });
    const superProfile = makeMockProfile({ uid: 'super_uid', email: ADMIN_EMAIL, username: 'alex' });
    assert.equal(isSuperAdminAccount(superUser, superProfile), true);
    assert.equal(getAdminRole(superUser, superProfile, false), 'super_admin');

    const jasonUser = makeMockUser({ uid: 'jason_uid', email: 'jason@example.com', emailVerified: true });
    const jasonProfile = makeMockProfile({ uid: 'jason_uid', email: 'jason@example.com', username: 'jason' });
    assert.equal(isSuperAdminAccount(jasonUser, jasonProfile), false);
    assert.equal(getAdminRole(jasonUser, jasonProfile, false), null);
    assert.equal(getAdminRole(jasonUser, jasonProfile, true), 'normal_admin');
    assert.equal(isAdminAccount(jasonUser, jasonProfile, false), false);
    assert.equal(isAdminAccount(jasonUser, jasonProfile, true), true);
  });

  it('restricts powerful commands for Normal Admin while allowing remaining commands', async () => {
    const normalAdmin: AdminActor = {
      uid: 'jason_uid',
      email: 'jason@example.com',
      username: 'jason',
      isAdmin: true,
      role: 'normal_admin',
    };

    for (const cmd of ['ban', 'elo', 'checkmate', 'win', 'coins', 'autopilot', 'op', 'admin', 'unadmin']) {
      assert.equal(canRoleExecuteCommand('super_admin', cmd), true);
      assert.equal(canRoleExecuteCommand('normal_admin', cmd), false);
    }

    for (const cmd of ['kick', 'unban', 'wins', 'losses', 'draws', 'xp', 'puzzles', 'streak', 'title', 'announce', 'inspect', 'help']) {
      assert.equal(canRoleExecuteCommand('normal_admin', cmd), true);
    }

    const banRes = await executeAdminCommand('/ban someuser cheating', normalAdmin);
    assert.equal(banRes.ok, false);
    assert.ok(banRes.message.includes('Super Admin'));

    const eloRes = await executeAdminCommand('/elo self +100', normalAdmin);
    assert.equal(eloRes.ok, false);
    assert.ok(eloRes.message.includes('Super Admin'));

    const cmRes = await executeAdminCommand('/checkmate', normalAdmin);
    assert.equal(cmRes.ok, false);
    assert.ok(cmRes.message.includes('Super Admin'));

    const coinsRes = await executeAdminCommand('/coins self +500', normalAdmin);
    assert.equal(coinsRes.ok, false);
    assert.ok(coinsRes.message.includes('Super Admin'));

    const apRes = await executeAdminCommand('/autopilot', normalAdmin);
    assert.equal(apRes.ok, false);
    assert.ok(apRes.message.includes('Super Admin'));

    const opRes = await executeAdminCommand('/op otheruser', normalAdmin);
    assert.equal(opRes.ok, false);
    assert.ok(opRes.message.includes('Super Admin'));

    const helpRes = await executeAdminCommand('/help', normalAdmin);
    assert.equal(helpRes.ok, true);
    assert.ok(!helpRes.details?.some((d) => d.startsWith('/ban ')));
    assert.ok(!helpRes.details?.some((d) => d.startsWith('/elo ')));
    assert.ok(helpRes.details?.some((d) => d.startsWith('/kick ')));
  });

  it('returns ok: false for unknown command', async () => {
    const res = await executeAdminCommand('/nonexistent_cmd arg1', ADMIN_ACTOR);
    assert.equal(res.ok, false);
    assert.equal(res.command, 'nonexistent_cmd');
    assert.ok(res.message.includes('/help'));
  });

  it('returns ok: false for empty input', async () => {
    const res = await executeAdminCommand('   ', ADMIN_ACTOR);
    assert.equal(res.ok, false);
    assert.equal(res.command, '');
    assert.ok(res.message.includes('Empty command'));
  });
});

describe('SSR Component Rendering (react-dom/server)', () => {
  it('renders AdminCommandBox in embedded mode', () => {
    const html = renderToStaticMarkup(
      React.createElement(AdminCommandBox, {
        mode: 'embedded',
        adminUser: ADMIN_ACTOR,
      })
    );
    assert.ok(html.includes('ADMIN CONSOLE'));
    assert.ok(html.includes('27 cmds'));
    assert.ok(html.includes('/op'));
    assert.ok(html.includes('/ELO'));
    assert.ok(html.includes('/checkmate'));
    assert.ok(html.includes('/win'));
    assert.ok(html.includes('/draw'));
    assert.ok(html.includes('/lose'));
    assert.ok(html.includes('/ban'));
    assert.ok(html.includes('/kick'));
  });

  it('renders AdminCommandBox in modal mode when open and empty when closed', () => {
    const openHtml = renderToStaticMarkup(
      React.createElement(AdminCommandBox, {
        mode: 'modal',
        adminUser: ADMIN_ACTOR,
        isOpen: true,
        onClose: () => {},
      })
    );
    assert.ok(openHtml.includes('ADMIN CONSOLE'));
    assert.ok(openHtml.includes('role="dialog"'));

    const closedHtml = renderToStaticMarkup(
      React.createElement(AdminCommandBox, {
        mode: 'modal',
        adminUser: ADMIN_ACTOR,
        isOpen: false,
        onClose: () => {},
      })
    );
    assert.equal(closedHtml, '');
  });

  it('renders AdminPanelView for authorized admin vs unauthorized user', () => {
    const adminHtml = renderToStaticMarkup(
      React.createElement(AdminPanelView, {
        firebaseUser: makeMockUser(),
        userProfile: makeMockProfile(),
        progression: null,
        onViewProfile: () => {},
      })
    );
    assert.ok(adminHtml.includes('Admin Control Panel'));
    assert.ok(adminHtml.includes('ADMIN CONSOLE'));

    const unauthHtml = renderToStaticMarkup(
      React.createElement(AdminPanelView, {
        firebaseUser: makeMockUser({ email: 'regular@example.com' }),
        userProfile: makeMockProfile({ email: 'regular@example.com', username: 'alex' }),
        progression: null,
        onViewProfile: () => {},
      })
    );
    assert.ok(unauthHtml.includes('Admin Access Required'));
    assert.ok(!unauthHtml.includes('Admin Control Panel'));
  });

  it('renders Admin Panel nav item in Sidebar only when isAdmin is true', () => {
    const adminSidebar = renderToStaticMarkup(
      React.createElement(Sidebar, {
        user: makeMockProfile(),
        activeNav: 'home',
        onSelectNav: () => {},
        activeMatchId: null,
        onResumeActiveMatch: () => {},
        pendingFriendRequestsCount: 0,
        pendingInvitesCount: 0,
        isAdmin: true,
        onLogout: () => {},
      })
    );
    assert.ok(adminSidebar.includes('nav-item-admin'));
    assert.ok(adminSidebar.includes('Admin Panel'));

    const userSidebar = renderToStaticMarkup(
      React.createElement(Sidebar, {
        user: makeMockProfile(),
        activeNav: 'home',
        onSelectNav: () => {},
        activeMatchId: null,
        onResumeActiveMatch: () => {},
        pendingFriendRequestsCount: 0,
        pendingInvitesCount: 0,
        isAdmin: false,
        onLogout: () => {},
      })
    );
    assert.ok(!userSidebar.includes('nav-item-admin'));
    assert.ok(!userSidebar.includes('Admin Panel'));
  });
});

describe('firestore.rules Static Security Verification', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rules = fs.readFileSync(rulesPath, 'utf8');

  it('defines isAdmin() checking src.polygot@gmail.com and isVerified()', () => {
    assert.match(
      rules,
      /function\s+isAdmin\(\)\s*\{[\s\S]*?isVerified\(\)[\s\S]*?src\.polygot@gmail\.com/
    );
  });

  it('defines isSuperAdmin() and prevents banning src.polygot@gmail.com', () => {
    assert.match(
      rules,
      /function\s+isSuperAdmin\(\)\s*\{[\s\S]*?isVerified\(\)[\s\S]*?src\.polygot\.@gmail\.com|function\s+isSuperAdmin\(\)\s*\{[\s\S]*?isVerified\(\)[\s\S]*?src\.polygot@gmail\.com/
    );
    assert.match(
      rules,
      /function\s+isNotBanned\(\)\s*\{[\s\S]*?isSuperAdmin\(\)/
    );
    assert.match(
      rules,
      /existing\(\)\.email\s*==\s*'src\.polygot@gmail\.com'[\s\S]*?incoming\(\)\.get\('isBanned',\s*false\)\s*==\s*true/
    );
  });

  it('defines isNotBanned() helper', () => {
    assert.match(rules, /function\s+isNotBanned\(\)\s*\{/);
  });

  it('preserves DD-02: no isAdmin field in any hasOnly(...) allowlist', () => {
    const hasOnlyMatches = rules.match(/hasOnly\(\[[\s\S]*?\]\)/g) ?? [];
    assert.ok(hasOnlyMatches.length > 0, 'Expected hasOnly(...) lists in firestore.rules');
    for (const block of hasOnlyMatches) {
      assert.ok(
        !block.includes("'isAdmin'") && !block.includes('"isAdmin"'),
        `DD-02 violation: found isAdmin in ${block}`
      );
    }
  });

  it('enforces Action D2 honest resignation security rules (conceding victory to opponent)', () => {
    assert.match(
      rules,
      /incoming\(\)\.resultReason\s*==\s*'resignation'/
    );
    assert.match(
      rules,
      /request\.auth\.uid\s*==\s*existing\(\)\.whiteId\s*&&\s*incoming\(\)\.result\s*==\s*'0-1'\s*&&\s*incoming\(\)\.winnerId\s*==\s*existing\(\)\.blackId/
    );
    assert.match(
      rules,
      /request\.auth\.uid\s*==\s*existing\(\)\.blackId\s*&&\s*incoming\(\)\.result\s*==\s*'1-0'\s*&&\s*incoming\(\)\.winnerId\s*==\s*existing\(\)\.whiteId/
    );
  });

  it('restricts in-match chat & emojis strictly to non-computer human matches', () => {
    assert.match(rules, /match\s+\/messages\/\{messageId\}/);
    assert.match(rules, /mode\s*!=\s*'computer'/);
    assert.match(rules, /match\s+\/chatRooms\/\{roomId\}\/messages\/\{messageId\}/);
  });
});

describe('Coach Session Admin Commands & MiniMax H2 Autopilot', () => {
  it('executes /checkmate, /win, /draw, /lose, and /autopilot h2flash/h2pro in an active Coach session', async () => {
    const concluded: string[] = [];
    let autopilotState: any = null;

    const coachSession = {
      isActive: true,
      playerColor: 'w' as const,
      label: 'Guided Game',
      concludeGame: (cmd: 'checkmate' | 'win' | 'draw' | 'lose') => {
        concluded.push(cmd);
        if (cmd === 'draw') return { result: '1/2-1/2' as const, message: 'Coach game concluded as a Draw (1/2-1/2).' };
        if (cmd === 'lose') return { result: '0-1' as const, message: 'Coach game forfeited (0-1). Coach wins.' };
        return { result: '1-0' as const, message: 'Instant Checkmate! You defeated Coach (1-0).' };
      },
    };

    const apFlash = await executeAdminCommand('/autopilot h2flash', ADMIN_ACTOR, {
      coachSession,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(apFlash.ok, true);
    assert.equal(autopilotState?.engine.name, 'MiniMax H2 Flash');

    const apPro = await executeAdminCommand('/autopilot h2pro', ADMIN_ACTOR, {
      coachSession,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(apPro.ok, true);
    assert.equal(autopilotState?.engine.name, 'MiniMax H2 Pro');
    assert.equal(autopilotState?.engine.depth, 7);
    assert.equal(autopilotState?.engine.timeBudgetMs, 220);

    const apG2 = await executeAdminCommand('/autopilot g2ultra', ADMIN_ACTOR, {
      coachSession,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(apG2.ok, true);
    assert.equal(autopilotState?.engine.name, 'MiniMax G2 Ultra');
    assert.equal(autopilotState?.engine.difficulty, 'ultra');
    assert.equal(autopilotState?.engine.depth, 18);

    const cm = await executeAdminCommand('/checkmate', ADMIN_ACTOR, {
      coachSession,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(cm.ok, true);
    assert.ok(cm.message.includes('Checkmate'));
    assert.equal(autopilotState, null);
    assert.deepEqual(concluded, ['checkmate']);
  });

  it('keeps MiniMax H2 Pro (original) and MiniMax G2 Ultra (upgraded) coexisting cleanly', () => {
    assert.equal(AUTOPILOT_MINIMAX_H2_PRO.id, 'computer_minimax_h2_pro');
    assert.equal(AUTOPILOT_MINIMAX_H2_PRO.difficulty, 'pro');
    assert.equal(AUTOPILOT_MINIMAX_H2_PRO.depth, 7);
    assert.equal(AUTOPILOT_MINIMAX_H2_PRO.timeBudgetMs, 220);

    assert.equal(AUTOPILOT_MINIMAX_G2_ULTRA.id, 'computer_minimax_g2_ultra');
    assert.equal(AUTOPILOT_MINIMAX_G2_ULTRA.difficulty, 'ultra');
    assert.equal(AUTOPILOT_MINIMAX_G2_ULTRA.depth, 18);
    assert.equal(AUTOPILOT_MINIMAX_G2_ULTRA.timeBudgetMs, 1100);
    assert.ok(AUTOPILOT_MINIMAX_G2_ULTRA.rating > AUTOPILOT_MINIMAX_H2_PRO.rating);

    // Mate-in-1 (Scholar's mate pattern: Qxf7#)
    const mateFen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const h2Move = computeH2BestMove(mateFen, { maxDepth: 7, timeBudgetMs: 120 });
    const g2Move = computeG2BestMove(mateFen, { maxDepth: 12, timeBudgetMs: 200 });
    assert.deepEqual(h2Move, { from: 'h5', to: 'f7', promotion: undefined });
    assert.deepEqual(g2Move, { from: 'h5', to: 'f7', promotion: undefined });
  });
});

describe('MiniMax H3 Ultra C++20 WebAssembly NNUE Engine', () => {
  it('configures MiniMax H3 Ultra at 3450 rating with apex ultra parameters', () => {
    assert.equal(MINIMAX_H3_ULTRA.id, 'computer_minimax_h3_ultra');
    assert.equal(MINIMAX_H3_ULTRA.difficulty, 'ultra');
    assert.equal(MINIMAX_H3_ULTRA.rating, 3450);
    assert.ok(MINIMAX_H3_ULTRA.rating <= 3500, 'Rating must satisfy firestore.rules max rating of 3500');
    assert.ok(MINIMAX_H3_ULTRA.rating > 3250, 'MiniMax H3 Ultra rating must surpass Komodo Dragon 3250');
    assert.equal(MINIMAX_H3_ULTRA.depth, 24);
    assert.equal(MINIMAX_H3_ULTRA.timeBudgetMs, 1200);

    const botInList = COMPUTER_BOTS.find((b) => b.id === 'computer_minimax_h3_ultra');
    assert.ok(botInList, 'MiniMax H3 Ultra must be included in COMPUTER_BOTS roster');
    assert.equal(UPCOMING_H3_MODELS.length, 0, 'MiniMax H3 Ultra is complete and no longer upcoming');
  });

  it('activates MiniMax H3 Ultra via /autopilot h3ultra and /autopilot wasm', async () => {
    let autopilotState: any = null;
    const activeMatch = {
      matchId: 'match_h3_test',
      mode: 'online',
      status: 'active',
      whiteId: ADMIN_ACTOR.uid,
      whiteUsername: 'alex',
      whiteRating: 1500,
      blackId: 'opp_1',
      blackUsername: 'opponent',
      blackRating: 1500,
    } as any;

    const resH3 = await executeAdminCommand('/autopilot h3ultra', ADMIN_ACTOR, {
      activeMatch,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(resH3.ok, true);
    assert.equal(autopilotState?.engine.name, 'MiniMax H3 Ultra');
    assert.equal(autopilotState?.engine.rating, 3450);

    const resWasm = await executeAdminCommand('/autopilot wasm', ADMIN_ACTOR, {
      activeMatch,
      onSetAutopilot: (s) => {
        autopilotState = s;
      },
    });
    assert.equal(resWasm.ok, true);
    assert.equal(autopilotState?.engine.name, 'MiniMax H3 Ultra');

    // Bare /autopilot h3 is not recognized; must be /autopilot h3ultra
    const resBare = await executeAdminCommand('/autopilot h3', ADMIN_ACTOR, {
      activeMatch,
    });
    assert.equal(resBare.ok, false);
    assert.ok(resBare.message.includes('Unknown engine "h3"'));
  });

  it('executes WASM search and finds tactical moves accurately', async () => {
    // Scholar's mate pattern: Qxf7#
    const mateFen = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
    const h3Move = await computeH3BestMoveWasm(mateFen, { maxDepth: 12, timeBudgetMs: 300 });
    assert.ok(h3Move, 'H3 WASM engine returned a valid move');
    assert.deepEqual(h3Move, { from: 'h5', to: 'f7', promotion: undefined });
  });
});


