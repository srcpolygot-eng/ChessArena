# Chess Arena — Full-Scale Online Multiplayer Chess Platform

A complete, production-ready online chess platform built with **React, TypeScript, Vite, Tailwind CSS, Motion, Express, `chess.js`, Firebase Authentication, and Cloud Firestore**.

## Core Features

- **Untimed Classical Play**: Zero chess clocks, zero countdowns, and zero time-based forfeits — play at your own pace and reconnect anytime after refreshing or switching devices.
- **Firebase Authentication & Unique Accounts**:
  - Continue with Google (`signInWithPopup`)
  - Email & Password registration, login, verification, and password reset
  - Unique case-insensitive username registry (`/usernames/{usernameLower}`) enforced atomically via Firestore transactions
- **Real-Time Multiplayer Modes**:
  - **Play Online**: Automatic real-time matchmaking queue (`/matchmakingQueue`) pairing live authenticated players across devices
  - **Play with a Friend**: Search players by username, choose colors, send real-time match invitations (`/matchInvitations`), and launch immediately on acceptance
  - **Play Against Computer (MiniMax H2 & G2 Engine Lineup)**: Native 0x88 Web Worker AI chess engines:
    - **MiniMax H2 Flash (`2480` GM)**: Native 0x88 zero-allocation engine with Zobrist hashing, PVS, and tapered evaluation
    - **MiniMax H2 Pro (`2820` GM)**: Deep Principal Variation Search with aspiration windows and ruthless tactical conversion
    - **MiniMax G2 Ultra (`3100` GM · Flagship)**: Zero-allocation 0x88 engine with persistent 64-bit Zobrist TT, Static Exchange Evaluation, Null-Move Pruning, Aspiration Windows, and tapered GM evaluation
    - **MiniMax H3 Ultra (in development · placeholder)**: Next-generation flagship written in C++ and compiled to WebAssembly. Design goal: out-calculate Komodo Dragon (`3450`) — not playable yet
  - **Private Match Rooms**: Generate 6-character room codes and shareable `?join=CODE` invitation links (`/privateRooms`)
- **Chess.com-Inspired Arena UI**:
  - Warm dark walnut-charcoal (`#302E2B` / `#262421`) & tournament green (`#81B64C`) 3D beveled controls, left navigation rail, live bot dialogue bubbles, FIDE/Ultra title badges, zebra-striped figurine algebraic notation (`♘f3`, `♗b5`), inline Coach move quality badges (`★`, `?!`, `?`, `??`), and GPU-accelerated Evaluation Bar
- **Complete Chess Rules & Server-Side Move Validation**:
  - Powered by `chess.js` with Express server-side move validation (`/api/chess/validate-move`) + Firestore `runTransaction` turn/moveCount guards
  - Castling, en passant, pawn promotion selector, check, checkmate, stalemate, draw by agreement, threefold repetition, fifty-move rule, insufficient material, and resignation
- **Social, Puzzles, History & Rankings**:
  - **Friends System**: Username search, incoming/outgoing friend requests, online/offline/in-game presence, direct challenges
  - **Tactical Puzzles**: Curated multi-move puzzles, Daily Puzzle streaks, Puzzle Rush, and Coach game review
  - **Match History & PGN Replay**: Step-by-step interactive replay board with auto-play and PGN export
  - **Global Leaderboard**: Sortable, filterable, paginated Elo standings
  - **Customization Settings**: Dark & Light themes, 4 board palettes, 3 Staunton vector piece styles, sound effects, and animation preferences

## Firestore Collections Architecture

| Collection | Purpose | Access Policy |
| :--- | :--- | :--- |
| `/users/{uid}` | Private user profile (PII email, settings, puzzle progress, stats) | Owner-only `get`, verified owner `create`/`update` |
| `/publicProfiles/{uid}` | Public non-PII player card for search, friends, leaderboard | Signed-in read (`isPublic == true`), verified owner write |
| `/usernames/{usernameLower}` | Atomic uniqueness lock for usernames | Signed-in `get`, verified owner `create`/`delete` |
| `/friendRequests/{requestId}` | Pending/accepted/rejected friend requests | Scoped strictly to `senderId` and `receiverId` |
| `/friendships/{friendshipId}` | Confirmed bidirectional friendships | Scoped strictly to participating `userIds` |
| `/matchmakingQueue/{uid}` | Real-time online matchmaking pool | Waiting entries listable; atomic pairing transaction |
| `/privateRooms/{roomCode}` | Maps 6-char room code to waiting private match | Lookup by exact code only (no `list`) |
| `/matchInvitations/{invitationId}` | Direct friend match challenges | Scoped strictly to `senderId` and `receiverId` |
| `/matches/{matchId}` | Live untimed multiplayer games & completed archive | Turn-locked moves, terminal-locked completed results |

## Installation & Running Locally

```bash
npm install
npm run dev
```

The Express + Vite server listens on `http://localhost:3000`.

To build for production:

```bash
npm run build
npm start
```

## Firebase Configuration & Enabling Email/Password

This workspace is pre-configured with `firebase-applet-config.json` and deployed `firestore.rules`.

1. **Google Authentication** is enabled automatically via Firebase provisioning.
2. **To enable Email/Password Sign-In & Registration**:
   - Open the [Firebase Console](https://console.firebase.google.com/) and select your project (`projectId` in `firebase-applet-config.json`).
   - Go to **Authentication → Sign-in method**.
   - Click **Add new provider → Email/Password**, toggle **Enable**, and click **Save**.
3. **Security Rules**:
   - Rules live in `/firestore.rules`, schema blueprint in `/firebase-blueprint.json`, and security audit specs in `/security_spec.md` and `/firestore.rules.test.ts`.
   - Lint rules anytime with `npx eslint firestore.rules`.
