/**
 * MiniMax G2 Native 0x88 Chess Engine (Gen-2 Zero-Allocation Grandmaster Architecture)
 *
 * High-speed, zero-allocation search engine using a 0x88 mailbox board,
 * 32-bit integer move encoding, preallocated typed-array move/undo stacks,
 * persistent 64-bit Zobrist transposition table, Static Exchange Evaluation (SEE),
 * Null-Move Pruning, Aspiration Windows, Reverse/Standard Futility Pruning,
 * Late Move Pruning, logarithmic LMR, Countermove + Killer + History Malus ordering,
 * Principal Variation Search (PVS), repetition detection, and tapered grandmaster evaluation.
 */

const EMPTY = 0;
const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
const BP = -1, BN = -2, BB = -3, BR = -4, BQ = -5, BK = -6;

// Move flags
const FLAG_NORMAL = 0;
const FLAG_EP = 1;
const FLAG_CASTLE = 2;
const FLAG_PROMO_Q = 4;
const FLAG_PROMO_R = 5;
const FLAG_PROMO_B = 6;
const FLAG_PROMO_N = 7;

// Castling bitmask
const CASTLE_WK = 1;
const CASTLE_WQ = 2;
const CASTLE_BK = 4;
const CASTLE_BQ = 8;

const INF = 1000000;
const MATE_SCORE = 99999;
const MATE_THRESHOLD = 90000;

const MAX_PLY = 128;
const MAX_MOVES = 256;

const PIECE_VAL_MG = [0, 100, 325, 345, 510, 960, 20000];
const PIECE_VAL_EG = [0, 115, 315, 345, 535, 980, 20000];
const SEE_VAL = [0, 100, 325, 345, 515, 960, 20000];

// Piece-square tables (from White's perspective, index 0 = a8 .. 63 = h1)
const PST_PAWN_MG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  55, 55, 55, 55, 55, 55, 55, 55,
  14, 14, 24, 36, 36, 24, 14, 14,
   5,  6, 16, 32, 32, 16,  6,  5,
   0,  4, 12, 30, 30, 12,  4,  0,
   4, -2, -4,  4,  4, -4, -2,  4,
   6, 12, 12,-24,-24, 12, 12,  6,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_PAWN_EG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  92, 92, 92, 92, 92, 92, 92, 92,
  56, 56, 56, 56, 56, 56, 56, 56,
  34, 34, 34, 34, 34, 34, 34, 34,
  16, 16, 16, 16, 16, 16, 16, 16,
   6,  6,  6,  6,  6,  6,  6,  6,
   0,  0,  0,  0,  0,  0,  0,  0,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_KNIGHT_MG = [
 -45,-30,-25,-25,-25,-25,-30,-45,
 -30,-15,  0,  6,  6,  0,-15,-30,
 -25,  6, 14, 18, 18, 14,  6,-25,
 -25,  8, 18, 24, 24, 18,  8,-25,
 -25,  6, 18, 24, 24, 18,  6,-25,
 -25,  6, 12, 16, 16, 12,  6,-25,
 -30,-15,  0,  4,  4,  0,-15,-30,
 -45,-16,-16,-20,-20,-16,-16,-45,
];

const PST_KNIGHT_EG = [
 -45,-35,-25,-25,-25,-25,-35,-45,
 -35,-15,  0,  4,  4,  0,-15,-35,
 -25,  4, 14, 18, 18, 14,  4,-25,
 -25,  6, 18, 22, 22, 18,  6,-25,
 -25,  6, 18, 22, 22, 18,  6,-25,
 -25,  4, 14, 18, 18, 14,  4,-25,
 -35,-15,  0,  4,  4,  0,-15,-35,
 -45,-35,-25,-25,-25,-25,-35,-45,
];

const PST_BISHOP_MG = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  4,  0,  0,  0,  0,  4,-10,
 -10,  4, 10, 14, 14, 10,  4,-10,
 -10,  8, 10, 16, 16, 10,  8,-10,
 -10,  4, 14, 16, 16, 14,  4,-10,
 -10, 12, 12, 12, 12, 12, 12,-10,
 -10, 10,  0,  0,  0,  0, 10,-10,
 -20,-10,-10,-10,-10,-10,-10,-20,
];

const PST_BISHOP_EG = [
 -16, -8, -8, -8, -8, -8, -8,-16,
  -8,  2,  4,  4,  4,  4,  2, -8,
  -8,  4, 10, 12, 12, 10,  4, -8,
  -8,  6, 12, 14, 14, 12,  6, -8,
  -8,  6, 12, 14, 14, 12,  6, -8,
  -8,  4, 10, 12, 12, 10,  4, -8,
  -8,  2,  4,  4,  4,  4,  2, -8,
 -16, -8, -8, -8, -8, -8, -8,-16,
];

const PST_ROOK_MG = [
   0,  0,  4,  8,  8,  4,  0,  0,
  10, 16, 16, 16, 16, 16, 16, 10,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
   0,  0,  6, 12, 12,  6,  0,  0,
];

const PST_ROOK_EG = [
   4,  4,  6,  8,  8,  6,  4,  4,
  12, 16, 16, 16, 16, 16, 16, 12,
   0,  2,  2,  2,  2,  2,  2,  0,
   0,  2,  2,  2,  2,  2,  2,  0,
   0,  2,  2,  2,  2,  2,  2,  0,
   0,  2,  2,  2,  2,  2,  2,  0,
   0,  2,  2,  2,  2,  2,  2,  0,
   0,  0,  4,  8,  8,  4,  0,  0,
];

const PST_QUEEN_MG = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  2,  0,  0,  0,  0,-10,
 -10,  2,  6,  6,  6,  6,  0,-10,
  -5,  0,  6,  8,  8,  6,  0, -5,
   0,  0,  6,  8,  8,  6,  0, -5,
 -10,  4,  6,  6,  6,  6,  0,-10,
 -10,  0,  4,  2,  2,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_QUEEN_EG = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  4,  4,  4,  4,  0,-10,
 -10,  4,  8, 10, 10,  8,  4,-10,
  -5,  4, 10, 12, 12, 10,  4, -5,
  -5,  4, 10, 12, 12, 10,  4, -5,
 -10,  4,  8, 10, 10,  8,  4,-10,
 -10,  0,  4,  4,  4,  4,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_KING_MG = [
 -35,-45,-45,-55,-55,-45,-45,-35,
 -35,-45,-45,-55,-55,-45,-45,-35,
 -35,-45,-45,-55,-55,-45,-45,-35,
 -35,-45,-45,-55,-55,-45,-45,-35,
 -25,-35,-35,-45,-45,-35,-35,-25,
 -12,-22,-22,-22,-22,-22,-22,-12,
  20, 22,  0, -4, -4,  0, 22, 20,
  24, 36, 14, -4, -4, 14, 36, 24,
];

const PST_KING_EG = [
 -50,-35,-25,-20,-20,-25,-35,-50,
 -30,-15,  0,  8,  8,  0,-15,-30,
 -25,  0, 18, 28, 28, 18,  0,-25,
 -20,  8, 28, 38, 38, 28,  8,-20,
 -20,  8, 28, 38, 38, 28,  8,-20,
 -25,  0, 18, 28, 28, 18,  0,-25,
 -30,-15,  0,  8,  8,  0,-15,-30,
 -50,-35,-25,-20,-20,-25,-35,-50,
];

const PASSED_PAWN_MG = [0, 12, 22, 36, 62, 100, 160, 0];
const PASSED_PAWN_EG = [0, 18, 34, 56, 95, 155, 240, 0];

// 0x88 direction offsets
const KNIGHT_DIRS = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_DIRS = [-17, -15, 15, 17];
const ROOK_DIRS = [-16, -1, 1, 16];
const QUEEN_DIRS = [-17, -16, -15, -1, 1, 15, 16, 17];

// Deterministic PRNG for 64-bit Zobrist hashing
let zSeedLo = 0x9e3779b9;
let zSeedHi = 0x85ebca6b;
function nextRand32(): number {
  zSeedLo ^= zSeedLo << 13;
  zSeedLo ^= zSeedLo >>> 17;
  zSeedLo ^= zSeedLo << 5;
  zSeedHi = (zSeedHi * 0x27d4eb2d + 0x165667b1) >>> 0;
  return (zSeedLo ^ zSeedHi) >>> 0;
}

const Z_PIECE_LO = new Uint32Array(13 * 64);
const Z_PIECE_HI = new Uint32Array(13 * 64);
for (let i = 0; i < Z_PIECE_LO.length; i++) {
  Z_PIECE_LO[i] = nextRand32();
  Z_PIECE_HI[i] = nextRand32();
}
const Z_SIDE_LO = nextRand32();
const Z_SIDE_HI = nextRand32();
const Z_CASTLE_LO = new Uint32Array(16);
const Z_CASTLE_HI = new Uint32Array(16);
for (let i = 0; i < 16; i++) {
  Z_CASTLE_LO[i] = nextRand32();
  Z_CASTLE_HI[i] = nextRand32();
}
const Z_EP_LO = new Uint32Array(129);
const Z_EP_HI = new Uint32Array(129);
for (let i = 0; i < 129; i++) {
  Z_EP_LO[i] = nextRand32();
  Z_EP_HI[i] = nextRand32();
}

// Precomputed LMR table [depth][moveIdx]
const LMR_TABLE = Array.from({ length: 64 }, (_, d) =>
  Array.from({ length: 64 }, (_, m) =>
    d >= 2 && m >= 2 ? Math.floor(0.75 + (Math.log(d) * Math.log(m)) / 2.25) : 0
  )
);

function sq0x88To64(sq: number): number {
  return ((sq >> 4) << 3) | (sq & 7);
}

function sq64To0x88(sq64: number): number {
  return ((sq64 >> 3) << 4) | (sq64 & 7);
}

function sqToAlg(sq: number): string {
  const file = String.fromCharCode(97 + (sq & 7));
  const rank = String(8 - (sq >> 4));
  return `${file}${rank}`;
}

function algToSq(alg: string): number {
  if (alg.length < 2) return -1;
  const f = alg.charCodeAt(0) - 97;
  const r = 8 - (alg.charCodeAt(1) - 48);
  if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
  return (r << 4) | f;
}

function packMove(from: number, to: number, captured: number, flags: number): number {
  return (from & 0xff) | ((to & 0xff) << 8) | (((captured + 8) & 0xf) << 16) | ((flags & 0xf) << 20);
}

// Persistent Transposition Table (524,288 entries, 64-bit hash verification)
const TT_SIZE = 1 << 19;
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

const ttHashLo = new Uint32Array(TT_SIZE);
const ttHashHi = new Uint32Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE);
const ttScore = new Int32Array(TT_SIZE);
const ttFlag = new Uint8Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE);
const ttGen = new Uint8Array(TT_SIZE);
let currentTtGen = 1;

// Preallocated zero-GC search stacks
const moveBuf = new Int32Array(MAX_PLY * MAX_MOVES);
const scoreBuf = new Int32Array(MAX_PLY * MAX_MOVES);
const quietsBuf = new Int32Array(MAX_PLY * MAX_MOVES);

const undoCastling = new Uint8Array(MAX_PLY);
const undoEp = new Int16Array(MAX_PLY);
const undoHashLo = new Uint32Array(MAX_PLY);
const undoHashHi = new Uint32Array(MAX_PLY);
const undoCaptured = new Int8Array(MAX_PLY);
const undoWKing = new Uint8Array(MAX_PLY);
const undoBKing = new Uint8Array(MAX_PLY);

const wPawnMinRank = new Int8Array(8);
const bPawnMaxRank = new Int8Array(8);
const wPawnCount = new Int8Array(8);
const bPawnCount = new Int8Array(8);
const seeGain = new Int32Array(32);
const seeSavedSq = new Int16Array(32);
const seeSavedPiece = new Int8Array(32);

class G2Board {
  board = new Int8Array(128);
  side = 1; // 1 = white, -1 = black
  castling = 0;
  ep = -1;
  wKingSq = 0x74;
  bKingSq = 0x04;
  hashLo = 0;
  hashHi = 0;

  loadFen(fen: string): boolean {
    this.board.fill(0);
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 2) return false;

    const rows = parts[0].split('/');
    if (rows.length !== 8) return false;

    for (let r = 0; r < 8; r++) {
      let c = 0;
      for (let i = 0; i < rows[r].length; i++) {
        const ch = rows[r][i];
        if (ch >= '1' && ch <= '8') {
          c += ch.charCodeAt(0) - 48;
        } else {
          const sq = (r << 4) | c;
          let p = EMPTY;
          switch (ch) {
            case 'P': p = WP; break;
            case 'N': p = WN; break;
            case 'B': p = WB; break;
            case 'R': p = WR; break;
            case 'Q': p = WQ; break;
            case 'K': p = WK; this.wKingSq = sq; break;
            case 'p': p = BP; break;
            case 'n': p = BN; break;
            case 'b': p = BB; break;
            case 'r': p = BR; break;
            case 'q': p = BQ; break;
            case 'k': p = BK; this.bKingSq = sq; break;
          }
          this.board[sq] = p;
          c++;
        }
      }
    }

    this.side = parts[1] === 'b' ? -1 : 1;
    this.castling = 0;
    const cStr = parts[2] || '-';
    if (cStr.includes('K')) this.castling |= CASTLE_WK;
    if (cStr.includes('Q')) this.castling |= CASTLE_WQ;
    if (cStr.includes('k')) this.castling |= CASTLE_BK;
    if (cStr.includes('q')) this.castling |= CASTLE_BQ;

    this.ep = parts[3] && parts[3] !== '-' ? algToSq(parts[3]) : -1;
    this.recomputeHash();
    return true;
  }

  recomputeHash(): void {
    let lo = 0;
    let hi = 0;
    for (let sq64 = 0; sq64 < 64; sq64++) {
      const p = this.board[sq64To0x88(sq64)];
      if (p !== 0) {
        const idx = (p + 6) * 64 + sq64;
        lo ^= Z_PIECE_LO[idx];
        hi ^= Z_PIECE_HI[idx];
      }
    }
    if (this.side === -1) {
      lo ^= Z_SIDE_LO;
      hi ^= Z_SIDE_HI;
    }
    lo ^= Z_CASTLE_LO[this.castling];
    hi ^= Z_CASTLE_HI[this.castling];
    if (this.ep >= 0) {
      lo ^= Z_EP_LO[this.ep];
      hi ^= Z_EP_HI[this.ep];
    }
    this.hashLo = lo >>> 0;
    this.hashHi = hi >>> 0;
  }

  nonPawnPhase(side: number): number {
    const b = this.board;
    let ph = 0;
    for (let sq64 = 0; sq64 < 64; sq64++) {
      const p = b[sq64To0x88(sq64)];
      if (side === 1) {
        if (p === WN || p === WB) ph += 1;
        else if (p === WR) ph += 2;
        else if (p === WQ) ph += 4;
      } else {
        if (p === BN || p === BB) ph += 1;
        else if (p === BR) ph += 2;
        else if (p === BQ) ph += 4;
      }
    }
    return ph;
  }

  isSquareAttacked(sq: number, bySide: number): boolean {
    const b = this.board;
    if (bySide === 1) {
      const s1 = sq + 15;
      if ((s1 & 0x88) === 0 && b[s1] === WP) return true;
      const s2 = sq + 17;
      if ((s2 & 0x88) === 0 && b[s2] === WP) return true;
    } else {
      const s1 = sq - 15;
      if ((s1 & 0x88) === 0 && b[s1] === BP) return true;
      const s2 = sq - 17;
      if ((s2 & 0x88) === 0 && b[s2] === BP) return true;
    }

    const kn = bySide === 1 ? WN : BN;
    for (let i = 0; i < 8; i++) {
      const t = sq + KNIGHT_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kn) return true;
    }

    const kg = bySide === 1 ? WK : BK;
    for (let i = 0; i < 8; i++) {
      const t = sq + QUEEN_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kg) return true;
    }

    const bi = bySide === 1 ? WB : BB;
    const qu = bySide === 1 ? WQ : BQ;
    for (let i = 0; i < 4; i++) {
      const dir = BISHOP_DIRS[i];
      let t = sq + dir;
      while ((t & 0x88) === 0) {
        const p = b[t];
        if (p !== 0) {
          if (p === bi || p === qu) return true;
          break;
        }
        t += dir;
      }
    }

    const rk = bySide === 1 ? WR : BR;
    for (let i = 0; i < 4; i++) {
      const dir = ROOK_DIRS[i];
      let t = sq + dir;
      while ((t & 0x88) === 0) {
        const p = b[t];
        if (p !== 0) {
          if (p === rk || p === qu) return true;
          break;
        }
        t += dir;
      }
    }

    return false;
  }

  inCheck(side: number): boolean {
    const kSq = side === 1 ? this.wKingSq : this.bKingSq;
    return this.isSquareAttacked(kSq, -side);
  }

  private findLeastValuableAttacker(sq: number, bySide: number): number {
    const b = this.board;
    if (bySide === 1) {
      const s1 = sq + 15;
      if ((s1 & 0x88) === 0 && b[s1] === WP) return s1;
      const s2 = sq + 17;
      if ((s2 & 0x88) === 0 && b[s2] === WP) return s2;
    } else {
      const s1 = sq - 15;
      if ((s1 & 0x88) === 0 && b[s1] === BP) return s1;
      const s2 = sq - 17;
      if ((s2 & 0x88) === 0 && b[s2] === BP) return s2;
    }

    const kn = bySide === 1 ? WN : BN;
    for (let i = 0; i < 8; i++) {
      const t = sq + KNIGHT_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kn) return t;
    }

    const bi = bySide === 1 ? WB : BB;
    for (let i = 0; i < 4; i++) {
      const dir = BISHOP_DIRS[i];
      let t = sq + dir;
      while ((t & 0x88) === 0) {
        const p = b[t];
        if (p !== 0) {
          if (p === bi) return t;
          break;
        }
        t += dir;
      }
    }

    const rk = bySide === 1 ? WR : BR;
    for (let i = 0; i < 4; i++) {
      const dir = ROOK_DIRS[i];
      let t = sq + dir;
      while ((t & 0x88) === 0) {
        const p = b[t];
        if (p !== 0) {
          if (p === rk) return t;
          break;
        }
        t += dir;
      }
    }

    const qu = bySide === 1 ? WQ : BQ;
    for (let i = 0; i < 8; i++) {
      const dir = QUEEN_DIRS[i];
      let t = sq + dir;
      while ((t & 0x88) === 0) {
        const p = b[t];
        if (p !== 0) {
          if (p === qu) return t;
          break;
        }
        t += dir;
      }
    }

    const kg = bySide === 1 ? WK : BK;
    for (let i = 0; i < 8; i++) {
      const t = sq + QUEEN_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kg) return t;
    }
    return -1;
  }

  see(mv: number): number {
    const from = mv & 0xff;
    const to = (mv >> 8) & 0xff;
    const flags = (mv >> 20) & 0xf;
    const b = this.board;

    let targetPiece = Math.abs(b[to]);
    if (flags === FLAG_EP) targetPiece = 1;
    let attackerPiece = Math.abs(b[from]);

    if (flags >= FLAG_PROMO_Q) {
      attackerPiece = flags === FLAG_PROMO_Q ? 5 : flags === FLAG_PROMO_R ? 4 : flags === FLAG_PROMO_B ? 3 : 2;
    }

    let d = 0;
    seeGain[0] = SEE_VAL[targetPiece];
    if (flags >= FLAG_PROMO_Q) {
      seeGain[0] += SEE_VAL[attackerPiece] - SEE_VAL[1];
    }

    let savedCount = 1;
    seeSavedSq[0] = from;
    seeSavedPiece[0] = b[from];
    b[from] = EMPTY;

    if (flags === FLAG_EP) {
      const epSq = this.side === 1 ? to + 16 : to - 16;
      seeSavedSq[savedCount] = epSq;
      seeSavedPiece[savedCount] = b[epSq];
      savedCount++;
      b[epSq] = EMPTY;
    }

    let side = -this.side;
    let lastVal = SEE_VAL[attackerPiece];

    while (d < 30) {
      const attSq = this.findLeastValuableAttacker(to, side);
      if (attSq < 0) break;

      d++;
      seeGain[d] = lastVal - seeGain[d - 1];
      if (Math.max(-seeGain[d - 1], seeGain[d]) < 0) {
        break;
      }

      const nextPiece = b[attSq];
      lastVal = SEE_VAL[Math.abs(nextPiece)];
      seeSavedSq[savedCount] = attSq;
      seeSavedPiece[savedCount] = nextPiece;
      savedCount++;
      b[attSq] = EMPTY;
      side = -side;
    }

    for (let i = savedCount - 1; i >= 0; i--) {
      b[seeSavedSq[i]] = seeSavedPiece[i];
    }

    while (d > 0) {
      seeGain[d - 1] = -Math.max(-seeGain[d - 1], seeGain[d]);
      d--;
    }

    return seeGain[0];
  }

  makeNullMove(ply: number): void {
    undoEp[ply] = this.ep;
    undoHashLo[ply] = this.hashLo;
    undoHashHi[ply] = this.hashHi;

    let lo = this.hashLo;
    let hi = this.hashHi;
    if (this.ep >= 0) {
      lo ^= Z_EP_LO[this.ep];
      hi ^= Z_EP_HI[this.ep];
      this.ep = -1;
    }
    this.side = -this.side;
    lo ^= Z_SIDE_LO;
    hi ^= Z_SIDE_HI;
    this.hashLo = lo >>> 0;
    this.hashHi = hi >>> 0;
  }

  unmakeNullMove(ply: number): void {
    this.side = -this.side;
    this.ep = undoEp[ply];
    this.hashLo = undoHashLo[ply];
    this.hashHi = undoHashHi[ply];
  }

  makeMove(mv: number, ply: number): void {
    const from = mv & 0xff;
    const to = (mv >> 8) & 0xff;
    const flags = (mv >> 20) & 0xf;
    const b = this.board;
    const piece = b[from];
    const captured = b[to];

    undoCastling[ply] = this.castling;
    undoEp[ply] = this.ep;
    undoHashLo[ply] = this.hashLo;
    undoHashHi[ply] = this.hashHi;
    undoCaptured[ply] = captured;
    undoWKing[ply] = this.wKingSq;
    undoBKing[ply] = this.bKingSq;

    let lo = this.hashLo;
    let hi = this.hashHi;
    if (this.ep >= 0) {
      lo ^= Z_EP_LO[this.ep];
      hi ^= Z_EP_HI[this.ep];
    }
    lo ^= Z_CASTLE_LO[this.castling];
    hi ^= Z_CASTLE_HI[this.castling];

    const fromIdx = (piece + 6) * 64 + sq0x88To64(from);
    lo ^= Z_PIECE_LO[fromIdx];
    hi ^= Z_PIECE_HI[fromIdx];

    b[from] = EMPTY;
    if (captured !== EMPTY) {
      const capIdx = (captured + 6) * 64 + sq0x88To64(to);
      lo ^= Z_PIECE_LO[capIdx];
      hi ^= Z_PIECE_HI[capIdx];
    }

    let placed = piece;
    if (flags >= FLAG_PROMO_Q) {
      const promoType = flags === FLAG_PROMO_Q ? 5 : flags === FLAG_PROMO_R ? 4 : flags === FLAG_PROMO_B ? 3 : 2;
      placed = this.side === 1 ? promoType : -promoType;
    }

    b[to] = placed;
    const toIdx = (placed + 6) * 64 + sq0x88To64(to);
    lo ^= Z_PIECE_LO[toIdx];
    hi ^= Z_PIECE_HI[toIdx];

    if (flags === FLAG_EP) {
      const capSq = this.side === 1 ? to + 16 : to - 16;
      const epPawn = b[capSq];
      b[capSq] = EMPTY;
      const epIdx = (epPawn + 6) * 64 + sq0x88To64(capSq);
      lo ^= Z_PIECE_LO[epIdx];
      hi ^= Z_PIECE_HI[epIdx];
    } else if (flags === FLAG_CASTLE) {
      if (to === 0x76) {
        b[0x77] = EMPTY; b[0x75] = WR;
        lo ^= Z_PIECE_LO[(WR + 6) * 64 + 63] ^ Z_PIECE_LO[(WR + 6) * 64 + 61];
        hi ^= Z_PIECE_HI[(WR + 6) * 64 + 63] ^ Z_PIECE_HI[(WR + 6) * 64 + 61];
      } else if (to === 0x72) {
        b[0x70] = EMPTY; b[0x73] = WR;
        lo ^= Z_PIECE_LO[(WR + 6) * 64 + 56] ^ Z_PIECE_LO[(WR + 6) * 64 + 59];
        hi ^= Z_PIECE_HI[(WR + 6) * 64 + 56] ^ Z_PIECE_HI[(WR + 6) * 64 + 59];
      } else if (to === 0x06) {
        b[0x07] = EMPTY; b[0x05] = BR;
        lo ^= Z_PIECE_LO[(BR + 6) * 64 + 7] ^ Z_PIECE_LO[(BR + 6) * 64 + 5];
        hi ^= Z_PIECE_HI[(BR + 6) * 64 + 7] ^ Z_PIECE_HI[(BR + 6) * 64 + 5];
      } else if (to === 0x02) {
        b[0x00] = EMPTY; b[0x03] = BR;
        lo ^= Z_PIECE_LO[(BR + 6) * 64 + 0] ^ Z_PIECE_LO[(BR + 6) * 64 + 3];
        hi ^= Z_PIECE_HI[(BR + 6) * 64 + 0] ^ Z_PIECE_HI[(BR + 6) * 64 + 3];
      }
    }

    if (piece === WK) this.wKingSq = to;
    else if (piece === BK) this.bKingSq = to;

    if (this.castling !== 0) {
      if (from === 0x74 || to === 0x74) this.castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from === 0x04 || to === 0x04) this.castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (from === 0x77 || to === 0x77) this.castling &= ~CASTLE_WK;
      if (from === 0x70 || to === 0x70) this.castling &= ~CASTLE_WQ;
      if (from === 0x07 || to === 0x07) this.castling &= ~CASTLE_BK;
      if (from === 0x00 || to === 0x00) this.castling &= ~CASTLE_BQ;
    }

    this.ep = -1;
    if (piece === WP && from - to === 32) {
      this.ep = from - 16;
      lo ^= Z_EP_LO[this.ep];
      hi ^= Z_EP_HI[this.ep];
    } else if (piece === BP && to - from === 32) {
      this.ep = from + 16;
      lo ^= Z_EP_LO[this.ep];
      hi ^= Z_EP_HI[this.ep];
    }

    lo ^= Z_CASTLE_LO[this.castling];
    hi ^= Z_CASTLE_HI[this.castling];
    this.side = -this.side;
    lo ^= Z_SIDE_LO;
    hi ^= Z_SIDE_HI;
    this.hashLo = lo >>> 0;
    this.hashHi = hi >>> 0;
  }

  unmakeMove(mv: number, ply: number): void {
    const from = mv & 0xff;
    const to = (mv >> 8) & 0xff;
    const flags = (mv >> 20) & 0xf;
    const b = this.board;

    this.side = -this.side;
    const moved = flags >= FLAG_PROMO_Q ? (this.side === 1 ? WP : BP) : b[to];

    b[from] = moved;
    b[to] = undoCaptured[ply];

    if (flags === FLAG_EP) {
      const capSq = this.side === 1 ? to + 16 : to - 16;
      b[capSq] = this.side === 1 ? BP : WP;
    } else if (flags === FLAG_CASTLE) {
      if (to === 0x76) { b[0x75] = EMPTY; b[0x77] = WR; }
      else if (to === 0x72) { b[0x73] = EMPTY; b[0x70] = WR; }
      else if (to === 0x06) { b[0x05] = EMPTY; b[0x07] = BR; }
      else if (to === 0x02) { b[0x03] = EMPTY; b[0x00] = BR; }
    }

    this.castling = undoCastling[ply];
    this.ep = undoEp[ply];
    this.hashLo = undoHashLo[ply];
    this.hashHi = undoHashHi[ply];
    this.wKingSq = undoWKing[ply];
    this.bKingSq = undoBKing[ply];
  }

  generateMovesInto(offset: number, capturesOnly: boolean): number {
    let count = 0;
    const b = this.board;
    const us = this.side;

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = b[sq];
      if (p === 0 || (us === 1 ? p < 0 : p > 0)) continue;

      const absP = p > 0 ? p : -p;

      if (absP === 1) {
        const dir = us === 1 ? -16 : 16;
        const startRank = us === 1 ? 6 : 1;
        const promoRank = us === 1 ? 0 : 7;

        const capDirs = us === 1 ? [-17, -15] : [15, 17];
        for (let i = 0; i < 2; i++) {
          const to = sq + capDirs[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target !== 0 && (us === 1 ? target < 0 : target > 0)) {
            if ((to >> 4) === promoRank) {
              moveBuf[offset + count++] = packMove(sq, to, target, FLAG_PROMO_Q);
              moveBuf[offset + count++] = packMove(sq, to, target, FLAG_PROMO_N);
            } else {
              moveBuf[offset + count++] = packMove(sq, to, target, FLAG_NORMAL);
            }
          } else if (to === this.ep) {
            moveBuf[offset + count++] = packMove(sq, to, us === 1 ? BP : WP, FLAG_EP);
          }
        }

        const oneStep = sq + dir;
        if ((oneStep & 0x88) === 0 && b[oneStep] === EMPTY) {
          if ((oneStep >> 4) === promoRank) {
            moveBuf[offset + count++] = packMove(sq, oneStep, 0, FLAG_PROMO_Q);
            moveBuf[offset + count++] = packMove(sq, oneStep, 0, FLAG_PROMO_N);
          } else if (!capturesOnly) {
            moveBuf[offset + count++] = packMove(sq, oneStep, 0, FLAG_NORMAL);
            if ((sq >> 4) === startRank) {
              const twoStep = sq + dir * 2;
              if (b[twoStep] === EMPTY) {
                moveBuf[offset + count++] = packMove(sq, twoStep, 0, FLAG_NORMAL);
              }
            }
          }
        }
      } else if (absP === 2) {
        for (let i = 0; i < 8; i++) {
          const to = sq + KNIGHT_DIRS[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target === EMPTY) {
            if (!capturesOnly) moveBuf[offset + count++] = packMove(sq, to, 0, FLAG_NORMAL);
          } else if (us === 1 ? target < 0 : target > 0) {
            moveBuf[offset + count++] = packMove(sq, to, target, FLAG_NORMAL);
          }
        }
      } else if (absP === 6) {
        for (let i = 0; i < 8; i++) {
          const to = sq + QUEEN_DIRS[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target === EMPTY) {
            if (!capturesOnly) moveBuf[offset + count++] = packMove(sq, to, 0, FLAG_NORMAL);
          } else if (us === 1 ? target < 0 : target > 0) {
            moveBuf[offset + count++] = packMove(sq, to, target, FLAG_NORMAL);
          }
        }
        if (!capturesOnly) {
          if (us === 1 && sq === 0x74) {
            if (
              (this.castling & CASTLE_WK) &&
              b[0x75] === EMPTY && b[0x76] === EMPTY && b[0x77] === WR &&
              !this.isSquareAttacked(0x74, -1) &&
              !this.isSquareAttacked(0x75, -1) &&
              !this.isSquareAttacked(0x76, -1)
            ) {
              moveBuf[offset + count++] = packMove(0x74, 0x76, 0, FLAG_CASTLE);
            }
            if (
              (this.castling & CASTLE_WQ) &&
              b[0x73] === EMPTY && b[0x72] === EMPTY && b[0x71] === EMPTY && b[0x70] === WR &&
              !this.isSquareAttacked(0x74, -1) &&
              !this.isSquareAttacked(0x73, -1) &&
              !this.isSquareAttacked(0x72, -1)
            ) {
              moveBuf[offset + count++] = packMove(0x74, 0x72, 0, FLAG_CASTLE);
            }
          } else if (us === -1 && sq === 0x04) {
            if (
              (this.castling & CASTLE_BK) &&
              b[0x05] === EMPTY && b[0x06] === EMPTY && b[0x07] === BR &&
              !this.isSquareAttacked(0x04, 1) &&
              !this.isSquareAttacked(0x05, 1) &&
              !this.isSquareAttacked(0x06, 1)
            ) {
              moveBuf[offset + count++] = packMove(0x04, 0x06, 0, FLAG_CASTLE);
            }
            if (
              (this.castling & CASTLE_BQ) &&
              b[0x03] === EMPTY && b[0x02] === EMPTY && b[0x01] === EMPTY && b[0x00] === BR &&
              !this.isSquareAttacked(0x04, 1) &&
              !this.isSquareAttacked(0x03, 1) &&
              !this.isSquareAttacked(0x02, 1)
            ) {
              moveBuf[offset + count++] = packMove(0x04, 0x02, 0, FLAG_CASTLE);
            }
          }
        }
      } else {
        const dirs = absP === 3 ? BISHOP_DIRS : absP === 4 ? ROOK_DIRS : QUEEN_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const dir = dirs[i];
          let to = sq + dir;
          while ((to & 0x88) === 0) {
            const target = b[to];
            if (target === EMPTY) {
              if (!capturesOnly) moveBuf[offset + count++] = packMove(sq, to, 0, FLAG_NORMAL);
            } else {
              if (us === 1 ? target < 0 : target > 0) {
                moveBuf[offset + count++] = packMove(sq, to, target, FLAG_NORMAL);
              }
              break;
            }
            to += dir;
          }
        }
      }
    }

    return count;
  }

  evaluate(): number {
    const b = this.board;
    let mgScore = 0;
    let egScore = 0;
    let phase = 0;

    let wBishops = 0;
    let bBishops = 0;
    let wKnights = 0;
    let bKnights = 0;
    let wQueens = 0;
    let bQueens = 0;
    let wTotalPawns = 0;
    let bTotalPawns = 0;

    for (let f = 0; f < 8; f++) {
      wPawnMinRank[f] = 8;
      bPawnMaxRank[f] = -1;
      wPawnCount[f] = 0;
      bPawnCount[f] = 0;
    }

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = b[sq];
      if (p === 0) continue;

      const isW = p > 0;
      const absP = isW ? p : -p;
      const r = sq64 >> 3;
      const f = sq64 & 7;
      const pstIdx = isW ? sq64 : ((7 - r) << 3) | f;

      let mg = PIECE_VAL_MG[absP];
      let eg = PIECE_VAL_EG[absP];

      if (absP === 1) {
        mg += PST_PAWN_MG[pstIdx];
        eg += PST_PAWN_EG[pstIdx];
        if (isW) {
          wTotalPawns++;
          wPawnCount[f]++;
          if (r < wPawnMinRank[f]) wPawnMinRank[f] = r;
        } else {
          bTotalPawns++;
          bPawnCount[f]++;
          if (r > bPawnMaxRank[f]) bPawnMaxRank[f] = r;
        }
      } else if (absP === 2) {
        phase += 1;
        if (isW) wKnights++; else bKnights++;
        mg += PST_KNIGHT_MG[pstIdx];
        eg += PST_KNIGHT_EG[pstIdx];
      } else if (absP === 3) {
        phase += 1;
        if (isW) wBishops++; else bBishops++;
        mg += PST_BISHOP_MG[pstIdx];
        eg += PST_BISHOP_EG[pstIdx];
      } else if (absP === 4) {
        phase += 2;
        mg += PST_ROOK_MG[pstIdx];
        eg += PST_ROOK_EG[pstIdx];
      } else if (absP === 5) {
        phase += 4;
        if (isW) wQueens++; else bQueens++;
        mg += PST_QUEEN_MG[pstIdx];
        eg += PST_QUEEN_EG[pstIdx];
      } else if (absP === 6) {
        mg += PST_KING_MG[pstIdx];
        eg += PST_KING_EG[pstIdx];
      }

      if (isW) {
        mgScore += mg;
        egScore += eg;
      } else {
        mgScore -= mg;
        egScore -= eg;
      }
    }

    if (wTotalPawns === 0 && bTotalPawns === 0 && phase <= 2) {
      if (phase <= 1) return 0;
      if (wBishops === 0 && bBishops === 0 && wKnights <= 1 && bKnights <= 1) return 0;
    }

    if (wBishops >= 2) { mgScore += 38; egScore += 56; }
    if (bBishops >= 2) { mgScore -= 38; egScore -= 56; }

    for (let f = 0; f < 8; f++) {
      if (wPawnCount[f] > 1) { mgScore -= 14 * (wPawnCount[f] - 1); egScore -= 20 * (wPawnCount[f] - 1); }
      if (bPawnCount[f] > 1) { mgScore += 14 * (bPawnCount[f] - 1); egScore += 20 * (bPawnCount[f] - 1); }

      const wLeft = f > 0 ? wPawnCount[f - 1] : 0;
      const wRight = f < 7 ? wPawnCount[f + 1] : 0;
      if (wPawnCount[f] > 0 && wLeft === 0 && wRight === 0) {
        mgScore -= bPawnCount[f] === 0 ? 18 : 12;
        egScore -= 18;
      }

      const bLeft = f > 0 ? bPawnCount[f - 1] : 0;
      const bRight = f < 7 ? bPawnCount[f + 1] : 0;
      if (bPawnCount[f] > 0 && bLeft === 0 && bRight === 0) {
        mgScore += wPawnCount[f] === 0 ? 18 : 12;
        egScore += 18;
      }
    }

    const wKingR = this.wKingSq >> 4;
    const wKingF = this.wKingSq & 7;
    const bKingR = this.bKingSq >> 4;
    const bKingF = this.bKingSq & 7;

    let wKingAttackers = 0;
    let bKingAttackers = 0;
    let wKingAttackWeight = 0;
    let bKingAttackWeight = 0;

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = b[sq];
      if (p === 0) continue;

      const isW = p > 0;
      const absP = isW ? p : -p;
      const r = sq64 >> 3;
      const f = sq64 & 7;

      if (absP === 1) {
        if (isW) {
          const adv = 7 - r;
          const bSame = bPawnMaxRank[f];
          const bL = f > 0 ? bPawnMaxRank[f - 1] : -1;
          const bR = f < 7 ? bPawnMaxRank[f + 1] : -1;
          if (bSame < r && bL < r && bR < r) {
            let bonusMg = PASSED_PAWN_MG[adv];
            let bonusEg = PASSED_PAWN_EG[adv];
            if ((f > 0 && b[sq + 15] === WP) || (f < 7 && b[sq + 17] === WP)) {
              bonusMg += 12;
              bonusEg += 24;
            }
            if (b[sq - 16] === EMPTY) {
              bonusEg += 14;
            }
            const distOwn = Math.max(Math.abs(wKingR - (r - 1)), Math.abs(wKingF - f));
            const distOpp = Math.max(Math.abs(bKingR - (r - 1)), Math.abs(bKingF - f));
            bonusEg += (distOpp * 2 - distOwn) * adv;
            mgScore += bonusMg;
            egScore += bonusEg;
          }
          if ((f > 0 && b[sq - 1] === WP) || (f > 0 && b[sq + 15] === WP) || (f < 7 && b[sq + 17] === WP)) {
            mgScore += 7;
            egScore += 8;
          }
        } else {
          const adv = r;
          const wSame = wPawnMinRank[f];
          const wL = f > 0 ? wPawnMinRank[f - 1] : 8;
          const wR = f < 7 ? wPawnMinRank[f + 1] : 8;
          if (wSame > r && wL > r && wR > r) {
            let bonusMg = PASSED_PAWN_MG[adv];
            let bonusEg = PASSED_PAWN_EG[adv];
            if ((f > 0 && b[sq - 17] === BP) || (f < 7 && b[sq - 15] === BP)) {
              bonusMg += 12;
              bonusEg += 24;
            }
            if (b[sq + 16] === EMPTY) {
              bonusEg += 14;
            }
            const distOwn = Math.max(Math.abs(bKingR - (r + 1)), Math.abs(bKingF - f));
            const distOpp = Math.max(Math.abs(wKingR - (r + 1)), Math.abs(wKingF - f));
            bonusEg += (distOpp * 2 - distOwn) * adv;
            mgScore -= bonusMg;
            egScore -= bonusEg;
          }
          if ((f > 0 && b[sq - 1] === BP) || (f > 0 && b[sq - 17] === BP) || (f < 7 && b[sq - 15] === BP)) {
            mgScore -= 7;
            egScore -= 8;
          }
        }
      } else if (absP === 2) {
        let mob = 0;
        let kz = 0;
        const oppKR = isW ? bKingR : wKingR;
        const oppKF = isW ? bKingF : wKingF;
        for (let i = 0; i < 8; i++) {
          const t = sq + KNIGHT_DIRS[i];
          if ((t & 0x88) !== 0) continue;
          const tp = b[t];
          if (tp === 0 || (isW ? tp < 0 : tp > 0)) {
            const enemyPawnAtt = isW
              ? (((t - 17) & 0x88) === 0 && b[t - 17] === BP) || (((t - 15) & 0x88) === 0 && b[t - 15] === BP)
              : (((t + 15) & 0x88) === 0 && b[t + 15] === WP) || (((t + 17) & 0x88) === 0 && b[t + 17] === WP);
            if (!enemyPawnAtt) mob++;
            const tr = t >> 4;
            const tf = t & 7;
            if (Math.abs(tr - oppKR) <= 1 && Math.abs(tf - oppKF) <= 1) kz++;
          }
        }
        const mobBonus = (mob - 4) * 5;
        let outpost = 0;
        if (isW && r >= 2 && r <= 4) {
          if (((f > 0 && b[sq + 15] === WP) || (f < 7 && b[sq + 17] === WP)) &&
              (f === 0 || bPawnMaxRank[f - 1] >= r) && (f === 7 || bPawnMaxRank[f + 1] >= r)) {
            outpost = 24;
          }
        } else if (!isW && r >= 3 && r <= 5) {
          if (((f > 0 && b[sq - 17] === BP) || (f < 7 && b[sq - 15] === BP)) &&
              (f === 0 || wPawnMinRank[f - 1] <= r) && (f === 7 || wPawnMinRank[f + 1] <= r)) {
            outpost = 24;
          }
        }
        if (isW) {
          mgScore += mobBonus + outpost;
          egScore += mobBonus + (outpost >> 1);
          if (kz > 0) { bKingAttackers++; bKingAttackWeight += kz * 10; }
        } else {
          mgScore -= mobBonus + outpost;
          egScore -= mobBonus + (outpost >> 1);
          if (kz > 0) { wKingAttackers++; wKingAttackWeight += kz * 10; }
        }
      } else if (absP === 3) {
        let mob = 0;
        let kz = 0;
        const oppKR = isW ? bKingR : wKingR;
        const oppKF = isW ? bKingF : wKingF;
        for (let i = 0; i < 4; i++) {
          const dir = BISHOP_DIRS[i];
          let t = sq + dir;
          while ((t & 0x88) === 0) {
            const tp = b[t];
            const tr = t >> 4;
            const tf = t & 7;
            if (Math.abs(tr - oppKR) <= 1 && Math.abs(tf - oppKF) <= 1) kz++;
            if (tp === 0) {
              mob++;
            } else {
              if (isW ? tp < 0 : tp > 0) mob++;
              break;
            }
            t += dir;
          }
        }
        const mobBonus = (mob - 6) * 4;
        if (isW) {
          mgScore += mobBonus;
          egScore += mobBonus;
          if (kz > 0) { bKingAttackers++; bKingAttackWeight += kz * 10; }
        } else {
          mgScore -= mobBonus;
          egScore -= mobBonus;
          if (kz > 0) { wKingAttackers++; wKingAttackWeight += kz * 10; }
        }
      } else if (absP === 4) {
        let mob = 0;
        let kz = 0;
        const oppKR = isW ? bKingR : wKingR;
        const oppKF = isW ? bKingF : wKingF;
        for (let i = 0; i < 4; i++) {
          const dir = ROOK_DIRS[i];
          let t = sq + dir;
          while ((t & 0x88) === 0) {
            const tp = b[t];
            const tr = t >> 4;
            const tf = t & 7;
            if (Math.abs(tr - oppKR) <= 1 && Math.abs(tf - oppKF) <= 1) kz++;
            if (tp === 0) {
              mob++;
            } else {
              if (isW ? tp < 0 : tp > 0) mob++;
              break;
            }
            t += dir;
          }
        }
        const mobMg = (mob - 7) * 2;
        const mobEg = (mob - 7) * 3;
        let fileBonusMg = 0;
        let fileBonusEg = 0;
        if (isW) {
          if (wPawnCount[f] === 0) {
            if (bPawnCount[f] === 0) { fileBonusMg += 24; fileBonusEg += 16; }
            else { fileBonusMg += 12; fileBonusEg += 8; }
          }
          if (r === 1 && (bKingR === 0 || bPawnMaxRank[0] === 1 || bPawnMaxRank[7] === 1)) {
            fileBonusMg += 22;
            fileBonusEg += 28;
          }
          mgScore += mobMg + fileBonusMg;
          egScore += mobEg + fileBonusEg;
          if (kz > 0) { bKingAttackers++; bKingAttackWeight += kz * 16; }
        } else {
          if (bPawnCount[f] === 0) {
            if (wPawnCount[f] === 0) { fileBonusMg += 24; fileBonusEg += 16; }
            else { fileBonusMg += 12; fileBonusEg += 8; }
          }
          if (r === 6 && (wKingR === 7 || wPawnMinRank[0] === 6 || wPawnMinRank[7] === 6)) {
            fileBonusMg += 22;
            fileBonusEg += 28;
          }
          mgScore -= mobMg + fileBonusMg;
          egScore -= mobEg + fileBonusEg;
          if (kz > 0) { wKingAttackers++; wKingAttackWeight += kz * 16; }
        }
      } else if (absP === 5) {
        let mob = 0;
        let kz = 0;
        const oppKR = isW ? bKingR : wKingR;
        const oppKF = isW ? bKingF : wKingF;
        for (let i = 0; i < 8; i++) {
          const dir = QUEEN_DIRS[i];
          let t = sq + dir;
          while ((t & 0x88) === 0) {
            const tp = b[t];
            const tr = t >> 4;
            const tf = t & 7;
            if (Math.abs(tr - oppKR) <= 1 && Math.abs(tf - oppKF) <= 1) kz++;
            if (tp === 0) {
              mob++;
            } else {
              if (isW ? tp < 0 : tp > 0) mob++;
              break;
            }
            t += dir;
          }
        }
        const mobBonus = (mob - 12) * 2;
        if (isW) {
          mgScore += mobBonus;
          egScore += mobBonus * 2;
          if (kz > 0) { bKingAttackers++; bKingAttackWeight += kz * 24; }
        } else {
          mgScore -= mobBonus;
          egScore -= mobBonus * 2;
          if (kz > 0) { wKingAttackers++; wKingAttackWeight += kz * 24; }
        }
      }
    }

    if (bQueens > 0) {
      let shield = 0;
      const fStart = Math.max(0, wKingF - 1);
      const fEnd = Math.min(7, wKingF + 1);
      for (let f = fStart; f <= fEnd; f++) {
        if (wKingR >= 6) {
          if (b[(6 << 4) | f] === WP) shield += 14;
          else if (b[(5 << 4) | f] === WP) shield += 8;
          else shield -= 12;
        }
        if (wPawnCount[f] === 0) shield -= 14;
      }
      const danger = wKingAttackers >= 2 ? (wKingAttackWeight * wKingAttackers) >> 2 : 0;
      mgScore += shield - danger;
    }

    if (wQueens > 0) {
      let shield = 0;
      const fStart = Math.max(0, bKingF - 1);
      const fEnd = Math.min(7, bKingF + 1);
      for (let f = fStart; f <= fEnd; f++) {
        if (bKingR <= 1) {
          if (b[(1 << 4) | f] === BP) shield += 14;
          else if (b[(2 << 4) | f] === BP) shield += 8;
          else shield -= 12;
        }
        if (bPawnCount[f] === 0) shield -= 14;
      }
      const danger = bKingAttackers >= 2 ? (bKingAttackWeight * bKingAttackers) >> 2 : 0;
      mgScore -= shield - danger;
    }

    if (phase <= 6 && Math.abs(egScore) >= 200) {
      const kDist = Math.abs(wKingR - bKingR) + Math.abs(wKingF - bKingF);
      if (egScore > 0) {
        const oppCenter = Math.abs(bKingR - 3.5) + Math.abs(bKingF - 3.5);
        egScore += Math.round(oppCenter * 10 + (14 - kDist) * 5);
      } else {
        const oppCenter = Math.abs(wKingR - 3.5) + Math.abs(wKingF - 3.5);
        egScore -= Math.round(oppCenter * 10 + (14 - kDist) * 5);
      }
    }

    const clampedPhase = phase > 24 ? 24 : phase;
    const scoreWhite = ((mgScore * clampedPhase + egScore * (24 - clampedPhase)) / 24) | 0;
    const tempo = this.side === 1 ? 12 : -12;
    return this.side === 1 ? scoreWhite + tempo : -(scoreWhite + tempo);
  }
}

export interface G2SearchOptions {
  maxDepth: number;
  timeBudgetMs: number;
  evalNoise?: number;
  priorPositionKeys?: string[];
}

function hashFenKey(fen: string): { lo: number; hi: number } | null {
  const b = new G2Board();
  if (!b.loadFen(fen)) return null;
  return { lo: b.hashLo, hi: b.hashHi };
}

export function computeG2BestMove(
  fen: string,
  options: G2SearchOptions
): { from: string; to: string; promotion?: string } | null {
  const pos = new G2Board();
  if (!pos.loadFen(fen)) return null;

  currentTtGen = (currentTtGen + 1) & 0xff;
  if (currentTtGen === 0) currentTtGen = 1;

  const killers = new Int32Array(MAX_PLY * 2);
  const history = new Int32Array(2 * 64 * 64);
  const countermoves = new Int32Array(64 * 64);

  const priorLo: number[] = [];
  const priorHi: number[] = [];
  if (options.priorPositionKeys) {
    for (let i = 0; i < options.priorPositionKeys.length; i++) {
      const h = hashFenKey(options.priorPositionKeys[i]);
      if (h) {
        priorLo.push(h.lo);
        priorHi.push(h.hi);
      }
    }
  }

  const pathLo = new Uint32Array(MAX_PLY);
  const pathHi = new Uint32Array(MAX_PLY);
  const staticEvalStack = new Int32Array(MAX_PLY);

  const startTime = performance.now();
  const budget = Math.max(25, options.timeBudgetMs);
  const deadline = startTime + budget;
  let nodes = 0;
  let aborted = false;

  const isRepetition = (lo: number, hi: number, ply: number): boolean => {
    for (let i = ply - 2; i >= 0; i -= 2) {
      if (pathLo[i] === lo && pathHi[i] === hi) return true;
    }
    for (let i = 0; i < priorLo.length; i++) {
      if (priorLo[i] === lo && priorHi[i] === hi) return true;
    }
    return false;
  };

  const scoreMove = (mv: number, ttBest: number, ply: number, sideIdx: number, prevMv: number): number => {
    if (mv === ttBest) return 10000000;
    const captured = ((mv >> 16) & 0xf) - 8;
    const flags = (mv >> 20) & 0xf;

    if (captured !== 0) {
      const seeScore = pos.see(mv);
      if (seeScore >= 0) {
        const attacker = Math.abs(pos.board[mv & 0xff]);
        return 2000000 + SEE_VAL[Math.abs(captured)] * 10 - SEE_VAL[attacker] + (flags >= FLAG_PROMO_Q ? 9000 : 0);
      }
      return -200000 + seeScore;
    }

    if (flags >= FLAG_PROMO_Q) {
      return 1500000 + (flags === FLAG_PROMO_Q ? 900 : 300);
    }

    if (mv === killers[ply * 2]) return 900000;
    if (mv === killers[ply * 2 + 1]) return 800000;
    if (prevMv > 0) {
      const pFrom64 = sq0x88To64(prevMv & 0xff);
      const pTo64 = sq0x88To64((prevMv >> 8) & 0xff);
      if (countermoves[(pFrom64 << 6) | pTo64] === mv) return 700000;
    }

    const from64 = sq0x88To64(mv & 0xff);
    const to64 = sq0x88To64((mv >> 8) & 0xff);
    return history[(sideIdx << 12) | (from64 << 6) | to64];
  };

  const sortRange = (offset: number, count: number, ttBest: number, ply: number, sideIdx: number, prevMv: number): void => {
    if (count <= 1) return;
    for (let i = 0; i < count; i++) {
      scoreBuf[offset + i] = scoreMove(moveBuf[offset + i], ttBest, ply, sideIdx, prevMv);
    }
    for (let i = 1; i < count; i++) {
      const m = moveBuf[offset + i];
      const sc = scoreBuf[offset + i];
      let j = i - 1;
      while (j >= 0 && scoreBuf[offset + j] < sc) {
        moveBuf[offset + j + 1] = moveBuf[offset + j];
        scoreBuf[offset + j + 1] = scoreBuf[offset + j];
        j--;
      }
      moveBuf[offset + j + 1] = m;
      scoreBuf[offset + j + 1] = sc;
    }
  };

  const quiescence = (alpha: number, beta: number, qPly: number, ply: number): number => {
    nodes++;
    if ((nodes & 2047) === 0 && performance.now() >= deadline) {
      aborted = true;
      return 0;
    }

    const standPat = pos.evaluate();
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qPly <= 0 || ply >= MAX_PLY - 2) return standPat;

    const offset = ply * MAX_MOVES;
    const count = pos.generateMovesInto(offset, true);
    const sideIdx = pos.side === 1 ? 0 : 1;
    sortRange(offset, count, 0, ply, sideIdx, 0);

    for (let i = 0; i < count; i++) {
      const mv = moveBuf[offset + i];
      const flags = (mv >> 20) & 0xf;
      const captured = Math.abs(((mv >> 16) & 0xf) - 8);

      if (flags < FLAG_PROMO_Q && standPat + SEE_VAL[captured] + 200 < alpha) {
        continue;
      }
      if (pos.see(mv) < 0) {
        continue;
      }

      pos.makeMove(mv, ply);
      if (pos.inCheck(-pos.side)) {
        pos.unmakeMove(mv, ply);
        continue;
      }
      const score = -quiescence(-beta, -alpha, qPly - 1, ply + 1);
      pos.unmakeMove(mv, ply);
      if (aborted) return 0;

      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (
    depth: number,
    ply: number,
    alpha: number,
    beta: number,
    allowNull: boolean,
    prevMv: number
  ): number => {
    nodes++;
    if ((nodes & 2047) === 0 && performance.now() >= deadline) {
      aborted = true;
      return 0;
    }

    if (ply > 0 && isRepetition(pos.hashLo, pos.hashHi, ply)) {
      return 0;
    }

    if (ply >= 100) {
      return pos.evaluate();
    }

    const inCheck = pos.inCheck(pos.side);
    let effDepth = inCheck && ply < 24 ? depth + 1 : depth;

    if (effDepth <= 0) {
      return quiescence(alpha, beta, 10, ply);
    }

    pathLo[ply] = pos.hashLo;
    pathHi[ply] = pos.hashHi;

    const alphaOrig = alpha;
    const isPv = beta - alpha > 1;
    const idx = pos.hashLo & TT_MASK;
    let ttBest = 0;

    if (ttHashLo[idx] === pos.hashLo && ttHashHi[idx] === pos.hashHi) {
      ttBest = ttMove[idx];
      if (!isPv && ttDepth[idx] >= effDepth) {
        let sc = ttScore[idx];
        if (sc > MATE_THRESHOLD) sc -= ply;
        else if (sc < -MATE_THRESHOLD) sc += ply;
        const fl = ttFlag[idx];
        if (fl === TT_EXACT) return sc;
        if (fl === TT_LOWER && sc > alpha) alpha = sc;
        else if (fl === TT_UPPER && sc < beta) beta = sc;
        if (alpha >= beta) return sc;
      }
    }

    if (effDepth >= 4 && ttBest === 0) {
      effDepth--;
    }

    const staticEval = inCheck ? -INF : pos.evaluate();
    staticEvalStack[ply] = staticEval;
    const improving = !inCheck && ply >= 2 && staticEval > staticEvalStack[ply - 2];

    if (!inCheck && !isPv && effDepth <= 5 && Math.abs(beta) < MATE_THRESHOLD) {
      const rfpMargin = 100 * effDepth - (improving ? 20 : 0);
      if (staticEval - rfpMargin >= beta) {
        return staticEval - rfpMargin;
      }
    }

    if (
      allowNull &&
      !inCheck &&
      !isPv &&
      effDepth >= 3 &&
      Math.abs(beta) < MATE_THRESHOLD &&
      staticEval >= beta &&
      pos.nonPawnPhase(pos.side) >= 3
    ) {
      const R = effDepth >= 6 ? 3 : 2;
      pos.makeNullMove(ply);
      const nullScore = -negamax(effDepth - 1 - R, ply + 1, -beta, -beta + 1, false, 0);
      pos.unmakeNullMove(ply);
      if (aborted) return 0;
      if (nullScore >= beta) {
        return nullScore >= MATE_THRESHOLD ? beta : nullScore;
      }
    }

    const offset = ply * MAX_MOVES;
    const count = pos.generateMovesInto(offset, false);
    const sideIdx = pos.side === 1 ? 0 : 1;
    sortRange(offset, count, ttBest, ply, sideIdx, prevMv);

    let bestScore = -INF;
    let bestMv = 0;
    let legalCount = 0;
    let quietsCount = 0;

    for (let i = 0; i < count; i++) {
      const mv = moveBuf[offset + i];
      const captured = ((mv >> 16) & 0xf) - 8;
      const flags = (mv >> 20) & 0xf;
      const fromSq = mv & 0xff;
      const toSq = (mv >> 8) & 0xff;
      const movedAbs = Math.abs(pos.board[fromSq]);
      const isPawn7th = movedAbs === 1 && (pos.side === 1 ? (toSq >> 4) === 1 : (toSq >> 4) === 6);
      const isQuiet = captured === 0 && flags < FLAG_PROMO_Q && !inCheck && !isPawn7th;

      if (!isPv && isQuiet && legalCount > 0 && bestScore > -MATE_THRESHOLD) {
        if (effDepth <= 4 && legalCount >= 5 + effDepth * effDepth) {
          continue;
        }
        if (effDepth <= 3 && staticEval + 150 * effDepth <= alpha) {
          continue;
        }
      }

      pos.makeMove(mv, ply);
      if (pos.inCheck(-pos.side)) {
        pos.unmakeMove(mv, ply);
        continue;
      }
      legalCount++;

      const givesCheck = pos.inCheck(pos.side);
      const ext = isPawn7th && ply < 24 ? 1 : 0;
      const nextDepth = effDepth - 1 + ext;

      let score: number;
      if (legalCount === 1) {
        score = -negamax(nextDepth, ply + 1, -beta, -alpha, true, mv);
      } else {
        let reduction = 0;
        if (effDepth >= 3 && legalCount >= 3 && isQuiet && !givesCheck) {
          const dIdx = Math.min(63, effDepth);
          const mIdx = Math.min(63, legalCount);
          reduction = LMR_TABLE[dIdx][mIdx];
          if (isPv) reduction = Math.max(0, reduction - 1);
          if (!improving) reduction++;
          const from64 = sq0x88To64(fromSq);
          const to64 = sq0x88To64(toSq);
          if (history[(sideIdx << 12) | (from64 << 6) | to64] > 20000) {
            reduction = Math.max(0, reduction - 1);
          }
          reduction = Math.min(nextDepth - 1, Math.max(0, reduction));
        }

        score = -negamax(nextDepth - reduction, ply + 1, -alpha - 1, -alpha, true, mv);
        if (!aborted && score > alpha && reduction > 0) {
          score = -negamax(nextDepth, ply + 1, -alpha - 1, -alpha, true, mv);
        }
        if (!aborted && score > alpha && score < beta) {
          score = -negamax(nextDepth, ply + 1, -beta, -alpha, true, mv);
        }
      }

      pos.unmakeMove(mv, ply);
      if (aborted) return 0;

      if (isQuiet) quietsBuf[offset + quietsCount++] = mv;

      if (score > bestScore) {
        bestScore = score;
        bestMv = mv;
        if (score > alpha) {
          alpha = score;
          if (alpha >= beta) {
            if (isQuiet) {
              if (killers[ply * 2] !== mv) {
                killers[ply * 2 + 1] = killers[ply * 2];
                killers[ply * 2] = mv;
              }
              if (prevMv > 0) {
                const pFrom64 = sq0x88To64(prevMv & 0xff);
                const pTo64 = sq0x88To64((prevMv >> 8) & 0xff);
                countermoves[(pFrom64 << 6) | pTo64] = mv;
              }
              const bonus = Math.min(4000, effDepth * effDepth * 24);
              const from64 = sq0x88To64(fromSq);
              const to64 = sq0x88To64(toSq);
              const hIdx = (sideIdx << 12) | (from64 << 6) | to64;
              history[hIdx] = Math.min(350000, history[hIdx] + bonus);

              for (let q = 0; q < quietsCount - 1; q++) {
                const qmv = quietsBuf[offset + q];
                const qf = sq0x88To64(qmv & 0xff);
                const qt = sq0x88To64((qmv >> 8) & 0xff);
                const qIdx = (sideIdx << 12) | (qf << 6) | qt;
                history[qIdx] = Math.max(-200000, history[qIdx] - (bonus >> 1));
              }
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inCheck ? -MATE_SCORE + ply : 0;
    }

    if (
      ttGen[idx] !== currentTtGen ||
      ttDepth[idx] <= effDepth ||
      (bestScore > alphaOrig && bestScore < beta)
    ) {
      ttHashLo[idx] = pos.hashLo;
      ttHashHi[idx] = pos.hashHi;
      ttDepth[idx] = effDepth;
      let storedScore = bestScore;
      if (storedScore > MATE_THRESHOLD) storedScore += ply;
      else if (storedScore < -MATE_THRESHOLD) storedScore -= ply;
      ttScore[idx] = storedScore;
      ttMove[idx] = bestMv;
      ttFlag[idx] = bestScore <= alphaOrig ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;
      ttGen[idx] = currentTtGen;
    }

    return bestScore;
  };

  // Build legal root moves
  const pseudoCount = pos.generateMovesInto(0, false);
  const legalRoot: number[] = [];
  for (let i = 0; i < pseudoCount; i++) {
    const mv = moveBuf[i];
    pos.makeMove(mv, 0);
    if (!pos.inCheck(-pos.side)) {
      legalRoot.push(mv);
    }
    pos.unmakeMove(mv, 0);
  }
  if (legalRoot.length === 0) return null;
  if (legalRoot.length === 1) {
    const mv = legalRoot[0];
    const flags = (mv >> 20) & 0xf;
    const promo =
      flags === FLAG_PROMO_Q ? 'q'
      : flags === FLAG_PROMO_R ? 'r'
      : flags === FLAG_PROMO_B ? 'b'
      : flags === FLAG_PROMO_N ? 'n'
      : undefined;
    return { from: sqToAlg(mv & 0xff), to: sqToAlg((mv >> 8) & 0xff), promotion: promo };
  }

  let bestRootMove = legalRoot[0];
  let bestRootScore = -INF;
  const sideIdx = pos.side === 1 ? 0 : 1;
  pathLo[0] = pos.hashLo;
  pathHi[0] = pos.hashHi;

  const runRootSearch = (depth: number, winAlpha: number, winBeta: number) => {
    for (let i = 0; i < legalRoot.length; i++) moveBuf[i] = legalRoot[i];
    sortRange(0, legalRoot.length, bestRootMove, 0, sideIdx, 0);
    for (let i = 0; i < legalRoot.length; i++) legalRoot[i] = moveBuf[i];

    let iterBest = legalRoot[0];
    let iterBestScore = -INF;
    let alpha = winAlpha;
    const beta = winBeta;

    for (let i = 0; i < legalRoot.length; i++) {
      const mv = legalRoot[i];
      pos.makeMove(mv, 0);

      let score: number;
      if (isRepetition(pos.hashLo, pos.hashHi, 1)) {
        score = 0;
      } else if (i === 0) {
        score = -negamax(depth - 1, 1, -beta, -alpha, true, mv);
      } else {
        score = -negamax(depth - 1, 1, -alpha - 1, -alpha, true, mv);
        if (!aborted && score > alpha && score < beta) {
          score = -negamax(depth - 1, 1, -beta, -alpha, true, mv);
        }
      }

      pos.unmakeMove(mv, 0);
      if (aborted) return { aborted: true, iterBest, iterBestScore };

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBest = mv;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }

    return { aborted: false, iterBest, iterBestScore };
  };

  for (let depth = 1; depth <= options.maxDepth; depth++) {
    const elapsed = performance.now() - startTime;
    if (depth > 4 && elapsed >= budget * 0.65) break;
    if (depth > 1 && performance.now() >= deadline) break;

    if (depth >= 4 && Math.abs(bestRootScore) < MATE_THRESHOLD) {
      let delta = 28;
      let winAlpha = bestRootScore - delta;
      let winBeta = bestRootScore + delta;
      let res = runRootSearch(depth, winAlpha, winBeta);

      while (!res.aborted && (res.iterBestScore <= winAlpha || res.iterBestScore >= winBeta)) {
        delta *= 3;
        if (delta > 600) {
          winAlpha = -INF;
          winBeta = INF;
        } else {
          if (res.iterBestScore <= winAlpha) winAlpha = bestRootScore - delta;
          if (res.iterBestScore >= winBeta) winBeta = bestRootScore + delta;
        }
        res = runRootSearch(depth, winAlpha, winBeta);
        if (winAlpha === -INF && winBeta === INF) break;
      }

      if (!res.aborted) {
        bestRootMove = res.iterBest;
        bestRootScore = res.iterBestScore;
        if (Math.abs(bestRootScore) >= MATE_THRESHOLD) break;
      } else {
        break;
      }
    } else {
      const res = runRootSearch(depth, -INF, INF);
      if (!res.aborted) {
        bestRootMove = res.iterBest;
        bestRootScore = res.iterBestScore;
        if (Math.abs(bestRootScore) >= MATE_THRESHOLD) break;
      } else {
        break;
      }
    }
  }

  const flags = (bestRootMove >> 20) & 0xf;
  const promotion =
    flags === FLAG_PROMO_Q ? 'q'
    : flags === FLAG_PROMO_R ? 'r'
    : flags === FLAG_PROMO_B ? 'b'
    : flags === FLAG_PROMO_N ? 'n'
    : undefined;

  return {
    from: sqToAlg(bestRootMove & 0xff),
    to: sqToAlg((bestRootMove >> 8) & 0xff),
    promotion,
  };
}
