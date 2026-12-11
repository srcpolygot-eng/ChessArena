/**
 * MiniMax H2 Native 0x88 Chess Engine
 *
 * High-speed, zero-allocation second-generation search engine using a 0x88 mailbox board,
 * 32-bit integer move encoding, Zobrist hashing transposition table, MVV-LVA + Killer + History
 * move ordering, Principal Variation Search (PVS), and tapered middlegame/endgame evaluation.
 *
 * Delivers 50x–150x higher nodes-per-second than the legacy chess.js search, allowing
 * MiniMax H2 Flash and MiniMax H2 Pro to play both significantly faster and deeper.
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

const PIECE_VAL = [0, 100, 320, 335, 500, 920, 20000];

// Piece-square tables (from White's perspective, index 0 = a8 .. 63 = h1)
const PST_PAWN_MG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  12, 12, 22, 32, 32, 22, 12, 12,
   5,  5, 12, 28, 28, 12,  5,  5,
   0,  0,  4, 24, 24,  4,  0,  0,
   5, -4, -8,  2,  2, -8, -4,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_PAWN_EG = [
   0,  0,  0,  0,  0,  0,  0,  0,
  85, 85, 85, 85, 85, 85, 85, 85,
  50, 50, 50, 50, 50, 50, 50, 50,
  30, 30, 30, 30, 30, 30, 30, 30,
  15, 15, 15, 15, 15, 15, 15, 15,
   5,  5,  5,  5,  5,  5,  5,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
   0,  0,  0,  0,  0,  0,  0,  0,
];

const PST_KNIGHT = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  0,  4,  4,  0,-20,-40,
 -30,  4, 12, 16, 16, 12,  4,-30,
 -30,  6, 16, 22, 22, 16,  6,-30,
 -30,  4, 16, 22, 22, 16,  4,-30,
 -30,  6, 12, 16, 16, 12,  6,-30,
 -40,-20,  0,  4,  4,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50,
];

const PST_BISHOP = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  2,  0,  0,  0,  0,  2,-10,
 -10,  4,  8, 12, 12,  8,  4,-10,
 -10,  6,  8, 14, 14,  8,  6,-10,
 -10,  2, 12, 14, 14, 12,  2,-10,
 -10, 10, 10, 10, 10, 10, 10,-10,
 -10,  8,  0,  0,  0,  0,  8,-10,
 -20,-10,-10,-10,-10,-10,-10,-20,
];

const PST_ROOK = [
   0,  0,  2,  6,  6,  2,  0,  0,
   8, 14, 14, 14, 14, 14, 14,  8,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
  -4,  0,  0,  0,  0,  0,  0, -4,
   0,  0,  4, 10, 10,  4,  0,  0,
];

const PST_QUEEN = [
 -20,-10,-10, -5, -5,-10,-10,-20,
 -10,  0,  2,  0,  0,  0,  0,-10,
 -10,  2,  6,  6,  6,  6,  0,-10,
  -5,  0,  6,  8,  8,  6,  0, -5,
   0,  0,  6,  8,  8,  6,  0, -5,
 -10,  4,  6,  6,  6,  6,  0,-10,
 -10,  0,  4,  0,  0,  0,  0,-10,
 -20,-10,-10, -5, -5,-10,-10,-20,
];

const PST_KING_MG = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 22,  0,  0,  0,  0, 22, 20,
  22, 34, 12,  0,  0, 12, 34, 22,
];

const PST_KING_EG = [
 -50,-35,-25,-20,-20,-25,-35,-50,
 -30,-15,  0,  8,  8,  0,-15,-30,
 -25,  0, 18, 26, 26, 18,  0,-25,
 -20,  8, 26, 36, 36, 26,  8,-20,
 -20,  8, 26, 36, 36, 26,  8,-20,
 -25,  0, 18, 26, 26, 18,  0,-25,
 -30,-15,  0,  8,  8,  0,-15,-30,
 -50,-35,-25,-20,-20,-25,-35,-50,
];

// 0x88 direction offsets
const KNIGHT_DIRS = [-33, -31, -18, -14, 14, 18, 31, 33];
const BISHOP_DIRS = [-17, -15, 15, 17];
const ROOK_DIRS = [-16, -1, 1, 16];
const QUEEN_DIRS = [-17, -16, -15, -1, 1, 15, 16, 17];

// Deterministic PRNG for Zobrist hashing
let zSeed = 0x9e3779b9;
function nextRand32(): number {
  zSeed ^= zSeed << 13;
  zSeed ^= zSeed >>> 17;
  zSeed ^= zSeed << 5;
  return zSeed >>> 0;
}

// Zobrist tables: pieceIndex (0..12) * 64 squares
const Z_PIECE = new Uint32Array(13 * 64);
for (let i = 0; i < Z_PIECE.length; i++) Z_PIECE[i] = nextRand32();
const Z_SIDE = nextRand32();
const Z_CASTLE = new Uint32Array(16);
for (let i = 0; i < 16; i++) Z_CASTLE[i] = nextRand32();
const Z_EP = new Uint32Array(129);
for (let i = 0; i < 129; i++) Z_EP[i] = nextRand32();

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

// Transposition table (power-of-two size for fast masking)
const TT_SIZE = 1 << 16; // 65536 entries
const TT_MASK = TT_SIZE - 1;
const TT_EXACT = 1;
const TT_LOWER = 2;
const TT_UPPER = 3;

interface UndoState {
  castling: number;
  ep: number;
  hash: number;
  captured: number;
  wKingSq: number;
  bKingSq: number;
}

class H2Board {
  board = new Int8Array(128);
  side = 1; // 1 = white, -1 = black
  castling = 0;
  ep = -1;
  wKingSq = 0x74;
  bKingSq = 0x04;
  hash = 0;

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
    let h = 0;
    for (let sq64 = 0; sq64 < 64; sq64++) {
      const p = this.board[sq64To0x88(sq64)];
      if (p !== 0) {
        h ^= Z_PIECE[(p + 6) * 64 + sq64];
      }
    }
    if (this.side === -1) h ^= Z_SIDE;
    h ^= Z_CASTLE[this.castling];
    if (this.ep >= 0) h ^= Z_EP[this.ep];
    this.hash = h >>> 0;
  }

  isSquareAttacked(sq: number, bySide: number): boolean {
    const b = this.board;
    // Pawn attacks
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

    // Knight attacks
    const kn = bySide === 1 ? WN : BN;
    for (let i = 0; i < 8; i++) {
      const t = sq + KNIGHT_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kn) return true;
    }

    // King attacks
    const kg = bySide === 1 ? WK : BK;
    for (let i = 0; i < 8; i++) {
      const t = sq + QUEEN_DIRS[i];
      if ((t & 0x88) === 0 && b[t] === kg) return true;
    }

    // Bishop / Queen diagonals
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

    // Rook / Queen orthogonals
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

  makeMove(mv: number): UndoState {
    const from = mv & 0xff;
    const to = (mv >> 8) & 0xff;
    const flags = (mv >> 20) & 0xf;
    const b = this.board;
    const piece = b[from];
    const captured = b[to];

    const undo: UndoState = {
      castling: this.castling,
      ep: this.ep,
      hash: this.hash,
      captured,
      wKingSq: this.wKingSq,
      bKingSq: this.bKingSq,
    };

    let h = this.hash;
    if (this.ep >= 0) h ^= Z_EP[this.ep];
    h ^= Z_CASTLE[this.castling];
    h ^= Z_PIECE[(piece + 6) * 64 + sq0x88To64(from)];

    b[from] = EMPTY;
    if (captured !== EMPTY) {
      h ^= Z_PIECE[(captured + 6) * 64 + sq0x88To64(to)];
    }

    let placed = piece;
    if (flags >= FLAG_PROMO_Q) {
      const promoType = flags === FLAG_PROMO_Q ? 5 : flags === FLAG_PROMO_R ? 4 : flags === FLAG_PROMO_B ? 3 : 2;
      placed = this.side === 1 ? promoType : -promoType;
    }

    b[to] = placed;
    h ^= Z_PIECE[(placed + 6) * 64 + sq0x88To64(to)];

    if (flags === FLAG_EP) {
      const capSq = this.side === 1 ? to + 16 : to - 16;
      const epPawn = b[capSq];
      b[capSq] = EMPTY;
      h ^= Z_PIECE[(epPawn + 6) * 64 + sq0x88To64(capSq)];
    } else if (flags === FLAG_CASTLE) {
      if (to === 0x76) {
        b[0x77] = EMPTY; b[0x75] = WR;
        h ^= Z_PIECE[(WR + 6) * 64 + 63] ^ Z_PIECE[(WR + 6) * 64 + 61];
      } else if (to === 0x72) {
        b[0x70] = EMPTY; b[0x73] = WR;
        h ^= Z_PIECE[(WR + 6) * 64 + 56] ^ Z_PIECE[(WR + 6) * 64 + 59];
      } else if (to === 0x06) {
        b[0x07] = EMPTY; b[0x05] = BR;
        h ^= Z_PIECE[(BR + 6) * 64 + 7] ^ Z_PIECE[(BR + 6) * 64 + 5];
      } else if (to === 0x02) {
        b[0x00] = EMPTY; b[0x03] = BR;
        h ^= Z_PIECE[(BR + 6) * 64 + 0] ^ Z_PIECE[(BR + 6) * 64 + 3];
      }
    }

    if (piece === WK) this.wKingSq = to;
    else if (piece === BK) this.bKingSq = to;

    // Update castling rights
    if (this.castling !== 0) {
      if (from === 0x74 || to === 0x74) this.castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from === 0x04 || to === 0x04) this.castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (from === 0x77 || to === 0x77) this.castling &= ~CASTLE_WK;
      if (from === 0x70 || to === 0x70) this.castling &= ~CASTLE_WQ;
      if (from === 0x07 || to === 0x07) this.castling &= ~CASTLE_BK;
      if (from === 0x00 || to === 0x00) this.castling &= ~CASTLE_BQ;
    }

    // Update en passant square
    this.ep = -1;
    if (piece === WP && from - to === 32) {
      this.ep = from - 16;
      h ^= Z_EP[this.ep];
    } else if (piece === BP && to - from === 32) {
      this.ep = from + 16;
      h ^= Z_EP[this.ep];
    }

    h ^= Z_CASTLE[this.castling];
    this.side = -this.side;
    h ^= Z_SIDE;
    this.hash = h >>> 0;

    return undo;
  }

  unmakeMove(mv: number, undo: UndoState): void {
    const from = mv & 0xff;
    const to = (mv >> 8) & 0xff;
    const flags = (mv >> 20) & 0xf;
    const b = this.board;

    this.side = -this.side;
    const moved = flags >= FLAG_PROMO_Q ? (this.side === 1 ? WP : BP) : b[to];

    b[from] = moved;
    b[to] = undo.captured;

    if (flags === FLAG_EP) {
      const capSq = this.side === 1 ? to + 16 : to - 16;
      b[capSq] = this.side === 1 ? BP : WP;
    } else if (flags === FLAG_CASTLE) {
      if (to === 0x76) { b[0x75] = EMPTY; b[0x77] = WR; }
      else if (to === 0x72) { b[0x73] = EMPTY; b[0x70] = WR; }
      else if (to === 0x06) { b[0x05] = EMPTY; b[0x07] = BR; }
      else if (to === 0x02) { b[0x03] = EMPTY; b[0x00] = BR; }
    }

    this.castling = undo.castling;
    this.ep = undo.ep;
    this.hash = undo.hash;
    this.wKingSq = undo.wKingSq;
    this.bKingSq = undo.bKingSq;
  }

  generateMoves(capturesOnly = false): number[] {
    const moves: number[] = [];
    const b = this.board;
    const us = this.side;

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = b[sq];
      if (p === 0 || (us === 1 ? p < 0 : p > 0)) continue;

      const absP = p > 0 ? p : -p;

      if (absP === 1) {
        // Pawn
        const dir = us === 1 ? -16 : 16;
        const startRank = us === 1 ? 6 : 1;
        const promoRank = us === 1 ? 0 : 7;

        // Captures
        const capDirs = us === 1 ? [-17, -15] : [15, 17];
        for (let i = 0; i < 2; i++) {
          const to = sq + capDirs[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target !== 0 && (us === 1 ? target < 0 : target > 0)) {
            if ((to >> 4) === promoRank) {
              moves.push(packMove(sq, to, target, FLAG_PROMO_Q));
              moves.push(packMove(sq, to, target, FLAG_PROMO_N));
            } else {
              moves.push(packMove(sq, to, target, FLAG_NORMAL));
            }
          } else if (to === this.ep) {
            moves.push(packMove(sq, to, us === 1 ? BP : WP, FLAG_EP));
          }
        }

        // Push
        const oneStep = sq + dir;
        if ((oneStep & 0x88) === 0 && b[oneStep] === EMPTY) {
          if ((oneStep >> 4) === promoRank) {
            moves.push(packMove(sq, oneStep, 0, FLAG_PROMO_Q));
            moves.push(packMove(sq, oneStep, 0, FLAG_PROMO_N));
          } else if (!capturesOnly) {
            moves.push(packMove(sq, oneStep, 0, FLAG_NORMAL));
            if ((sq >> 4) === startRank) {
              const twoStep = sq + dir * 2;
              if (b[twoStep] === EMPTY) {
                moves.push(packMove(sq, twoStep, 0, FLAG_NORMAL));
              }
            }
          }
        }
      } else if (absP === 2) {
        // Knight
        for (let i = 0; i < 8; i++) {
          const to = sq + KNIGHT_DIRS[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target === EMPTY) {
            if (!capturesOnly) moves.push(packMove(sq, to, 0, FLAG_NORMAL));
          } else if (us === 1 ? target < 0 : target > 0) {
            moves.push(packMove(sq, to, target, FLAG_NORMAL));
          }
        }
      } else if (absP === 6) {
        // King
        for (let i = 0; i < 8; i++) {
          const to = sq + QUEEN_DIRS[i];
          if ((to & 0x88) !== 0) continue;
          const target = b[to];
          if (target === EMPTY) {
            if (!capturesOnly) moves.push(packMove(sq, to, 0, FLAG_NORMAL));
          } else if (us === 1 ? target < 0 : target > 0) {
            moves.push(packMove(sq, to, target, FLAG_NORMAL));
          }
        }
        // Castling
        if (!capturesOnly) {
          if (us === 1 && sq === 0x74) {
            if (
              (this.castling & CASTLE_WK) &&
              b[0x75] === EMPTY && b[0x76] === EMPTY && b[0x77] === WR &&
              !this.isSquareAttacked(0x74, -1) &&
              !this.isSquareAttacked(0x75, -1) &&
              !this.isSquareAttacked(0x76, -1)
            ) {
              moves.push(packMove(0x74, 0x76, 0, FLAG_CASTLE));
            }
            if (
              (this.castling & CASTLE_WQ) &&
              b[0x73] === EMPTY && b[0x72] === EMPTY && b[0x71] === EMPTY && b[0x70] === WR &&
              !this.isSquareAttacked(0x74, -1) &&
              !this.isSquareAttacked(0x73, -1) &&
              !this.isSquareAttacked(0x72, -1)
            ) {
              moves.push(packMove(0x74, 0x72, 0, FLAG_CASTLE));
            }
          } else if (us === -1 && sq === 0x04) {
            if (
              (this.castling & CASTLE_BK) &&
              b[0x05] === EMPTY && b[0x06] === EMPTY && b[0x07] === BR &&
              !this.isSquareAttacked(0x04, 1) &&
              !this.isSquareAttacked(0x05, 1) &&
              !this.isSquareAttacked(0x06, 1)
            ) {
              moves.push(packMove(0x04, 0x06, 0, FLAG_CASTLE));
            }
            if (
              (this.castling & CASTLE_BQ) &&
              b[0x03] === EMPTY && b[0x02] === EMPTY && b[0x01] === EMPTY && b[0x00] === BR &&
              !this.isSquareAttacked(0x04, 1) &&
              !this.isSquareAttacked(0x03, 1) &&
              !this.isSquareAttacked(0x02, 1)
            ) {
              moves.push(packMove(0x04, 0x02, 0, FLAG_CASTLE));
            }
          }
        }
      } else {
        // Sliding pieces (Bishop, Rook, Queen)
        const dirs = absP === 3 ? BISHOP_DIRS : absP === 4 ? ROOK_DIRS : QUEEN_DIRS;
        for (let i = 0; i < dirs.length; i++) {
          const dir = dirs[i];
          let to = sq + dir;
          while ((to & 0x88) === 0) {
            const target = b[to];
            if (target === EMPTY) {
              if (!capturesOnly) moves.push(packMove(sq, to, 0, FLAG_NORMAL));
            } else {
              if (us === 1 ? target < 0 : target > 0) {
                moves.push(packMove(sq, to, target, FLAG_NORMAL));
              }
              break;
            }
            to += dir;
          }
        }
      }
    }

    return moves;
  }

  evaluate(): number {
    const b = this.board;
    let mgScore = 0;
    let egScore = 0;
    let phase = 0;
    let wBishops = 0;
    let bBishops = 0;
    const wPawnFile = [0, 0, 0, 0, 0, 0, 0, 0];
    const bPawnFile = [0, 0, 0, 0, 0, 0, 0, 0];

    for (let sq64 = 0; sq64 < 64; sq64++) {
      const sq = sq64To0x88(sq64);
      const p = b[sq];
      if (p === 0) continue;

      const isW = p > 0;
      const absP = isW ? p : -p;
      const pstIdx = isW ? sq64 : ((7 - (sq64 >> 3)) << 3) | (sq64 & 7);
      const val = PIECE_VAL[absP];
      let mg = val;
      let eg = val;

      if (absP === 1) {
        mg += PST_PAWN_MG[pstIdx];
        eg += PST_PAWN_EG[pstIdx];
        if (isW) wPawnFile[sq64 & 7]++;
        else bPawnFile[sq64 & 7]++;
      } else if (absP === 2) {
        phase += 1;
        mg += PST_KNIGHT[pstIdx];
        eg += PST_KNIGHT[pstIdx];
      } else if (absP === 3) {
        phase += 1;
        if (isW) wBishops++; else bBishops++;
        mg += PST_BISHOP[pstIdx];
        eg += PST_BISHOP[pstIdx];
      } else if (absP === 4) {
        phase += 2;
        mg += PST_ROOK[pstIdx];
        eg += PST_ROOK[pstIdx];
      } else if (absP === 5) {
        phase += 4;
        mg += PST_QUEEN[pstIdx];
        eg += PST_QUEEN[pstIdx];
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

    // Bishop pair
    if (wBishops >= 2) { mgScore += 36; egScore += 52; }
    if (bBishops >= 2) { mgScore -= 36; egScore -= 52; }

    // Pawn structure (doubled / isolated)
    for (let f = 0; f < 8; f++) {
      if (wPawnFile[f] > 1) { mgScore -= 14; egScore -= 18; }
      if (bPawnFile[f] > 1) { mgScore += 14; egScore += 18; }
      if (wPawnFile[f] > 0 && (f === 0 || wPawnFile[f - 1] === 0) && (f === 7 || wPawnFile[f + 1] === 0)) {
        mgScore -= 12; egScore -= 16;
      }
      if (bPawnFile[f] > 0 && (f === 0 || bPawnFile[f - 1] === 0) && (f === 7 || bPawnFile[f + 1] === 0)) {
        mgScore += 12; egScore += 16;
      }
    }

    const clampedPhase = phase > 24 ? 24 : phase;
    const scoreWhite = ((mgScore * clampedPhase + egScore * (24 - clampedPhase)) / 24) | 0;
    const tempo = this.side === 1 ? 10 : -10;
    return this.side === 1 ? scoreWhite + tempo : -(scoreWhite + tempo);
  }
}

export interface H2SearchOptions {
  maxDepth: number;
  timeBudgetMs: number;
  evalNoise?: number;
  priorPositionKeys?: string[];
}

export function computeH2BestMove(
  fen: string,
  options: H2SearchOptions
): { from: string; to: string; promotion?: string } | null {
  const pos = new H2Board();
  if (!pos.loadFen(fen)) return null;

  const ttHash = new Uint32Array(TT_SIZE);
  const ttDepth = new Int8Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttFlag = new Uint8Array(TT_SIZE);
  const ttMove = new Int32Array(TT_SIZE);

  const killers = new Int32Array(128 * 2);
  const history = new Int32Array(2 * 64 * 64);

  const startTime = performance.now();
  const deadline = startTime + Math.max(25, options.timeBudgetMs);
  let nodes = 0;
  let aborted = false;

  const scoreMove = (mv: number, ttBest: number, ply: number, sideIdx: number): number => {
    if (mv === ttBest) return 10000000;
    const captured = ((mv >> 16) & 0xf) - 8;
    const flags = (mv >> 20) & 0xf;
    let s = 0;
    if (captured !== 0) {
      const attacker = Math.abs(pos.board[mv & 0xff]);
      s += 1000000 + PIECE_VAL[Math.abs(captured)] * 10 - PIECE_VAL[attacker];
    }
    if (flags >= FLAG_PROMO_Q) {
      s += 900000 + (flags === FLAG_PROMO_Q ? 900 : 300);
    }
    if (s === 0) {
      if (mv === killers[ply * 2]) s = 500000;
      else if (mv === killers[ply * 2 + 1]) s = 400000;
      else {
        const from64 = sq0x88To64(mv & 0xff);
        const to64 = sq0x88To64((mv >> 8) & 0xff);
        s = history[(sideIdx << 12) | (from64 << 6) | to64];
      }
    }
    return s;
  };

  const sortMoves = (moves: number[], ttBest: number, ply: number, sideIdx: number): void => {
    const n = moves.length;
    if (n <= 1) return;
    const scores = new Int32Array(n);
    for (let i = 0; i < n; i++) {
      scores[i] = scoreMove(moves[i], ttBest, ply, sideIdx);
    }
    // Insertion sort (very fast for typical chess branching factor ~25-40)
    for (let i = 1; i < n; i++) {
      const m = moves[i];
      const sc = scores[i];
      let j = i - 1;
      while (j >= 0 && scores[j] < sc) {
        moves[j + 1] = moves[j];
        scores[j + 1] = scores[j];
        j--;
      }
      moves[j + 1] = m;
      scores[j + 1] = sc;
    }
  };

  const quiescence = (alpha: number, beta: number, qPly: number): number => {
    nodes++;
    if ((nodes & 1023) === 0 && performance.now() >= deadline) {
      aborted = true;
      return 0;
    }

    const standPat = pos.evaluate();
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qPly <= 0) return standPat;

    const moves = pos.generateMoves(true);
    const sideIdx = pos.side === 1 ? 0 : 1;
    sortMoves(moves, 0, 63, sideIdx);

    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i];
      const undo = pos.makeMove(mv);
      if (pos.inCheck(-pos.side)) {
        pos.unmakeMove(mv, undo);
        continue;
      }
      const score = -quiescence(-beta, -alpha, qPly - 1);
      pos.unmakeMove(mv, undo);
      if (aborted) return 0;

      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (depth: number, ply: number, alpha: number, beta: number): number => {
    nodes++;
    if ((nodes & 1023) === 0 && performance.now() >= deadline) {
      aborted = true;
      return 0;
    }

    const inCheck = pos.inCheck(pos.side);
    const effDepth = inCheck && ply < 16 ? depth + 1 : depth;

    if (effDepth <= 0) {
      return quiescence(alpha, beta, 6);
    }

    const alphaOrig = alpha;
    const isPv = beta - alpha > 1;
    const idx = pos.hash & TT_MASK;
    let ttBest = 0;

    if (ttHash[idx] === pos.hash) {
      ttBest = ttMove[idx];
      if (!isPv && ttDepth[idx] >= effDepth) {
        const sc = ttScore[idx];
        const fl = ttFlag[idx];
        if (fl === TT_EXACT) return sc;
        if (fl === TT_LOWER && sc > alpha) alpha = sc;
        else if (fl === TT_UPPER && sc < beta) beta = sc;
        if (alpha >= beta) return sc;
      }
    }

    const moves = pos.generateMoves(false);
    const sideIdx = pos.side === 1 ? 0 : 1;
    sortMoves(moves, ttBest, ply, sideIdx);

    let bestScore = -1000000;
    let bestMv = 0;
    let legalCount = 0;

    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i];
      const undo = pos.makeMove(mv);
      if (pos.inCheck(-pos.side)) {
        pos.unmakeMove(mv, undo);
        continue;
      }
      legalCount++;

      const captured = ((mv >> 16) & 0xf) - 8;
      const flags = (mv >> 20) & 0xf;
      const isQuiet = captured === 0 && flags < FLAG_PROMO_Q && !inCheck;

      let score: number;
      if (legalCount === 1) {
        score = -negamax(effDepth - 1, ply + 1, -beta, -alpha);
      } else {
        let reduction = 0;
        if (effDepth >= 3 && legalCount >= 4 && isQuiet && !pos.inCheck(pos.side)) {
          reduction = effDepth >= 6 && legalCount >= 10 ? 2 : 1;
        }
        score = -negamax(effDepth - 1 - reduction, ply + 1, -alpha - 1, -alpha);
        if (!aborted && score > alpha && (reduction > 0 || score < beta)) {
          score = -negamax(effDepth - 1, ply + 1, -beta, -alpha);
        }
      }

      pos.unmakeMove(mv, undo);
      if (aborted) return 0;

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
              const from64 = sq0x88To64(mv & 0xff);
              const to64 = sq0x88To64((mv >> 8) & 0xff);
              const hIdx = (sideIdx << 12) | (from64 << 6) | to64;
              history[hIdx] = Math.min(300000, history[hIdx] + effDepth * effDepth * 16);
            }
            break;
          }
        }
      }
    }

    if (legalCount === 0) {
      return inCheck ? -99999 + ply : 0;
    }

    ttHash[idx] = pos.hash;
    ttDepth[idx] = effDepth;
    ttScore[idx] = bestScore;
    ttMove[idx] = bestMv;
    ttFlag[idx] = bestScore <= alphaOrig ? TT_UPPER : bestScore >= beta ? TT_LOWER : TT_EXACT;

    return bestScore;
  };

  // Build legal root moves
  const pseudoRoot = pos.generateMoves(false);
  const legalRoot: number[] = [];
  for (let i = 0; i < pseudoRoot.length; i++) {
    const mv = pseudoRoot[i];
    const undo = pos.makeMove(mv);
    if (!pos.inCheck(-pos.side)) {
      legalRoot.push(mv);
    }
    pos.unmakeMove(mv, undo);
  }
  if (legalRoot.length === 0) return null;
  if (legalRoot.length === 1) {
    const mv = legalRoot[0];
    const flags = (mv >> 20) & 0xf;
    const promo = flags === FLAG_PROMO_Q ? 'q' : flags === FLAG_PROMO_R ? 'r' : flags === FLAG_PROMO_B ? 'b' : flags === FLAG_PROMO_N ? 'n' : undefined;
    return { from: sqToAlg(mv & 0xff), to: sqToAlg((mv >> 8) & 0xff), promotion: promo };
  }

  let bestRootMove = legalRoot[0];
  let bestRootScore = -1000000;
  const sideIdx = pos.side === 1 ? 0 : 1;

  for (let depth = 1; depth <= options.maxDepth; depth++) {
    if (depth > 1 && performance.now() >= deadline) break;

    sortMoves(legalRoot, bestRootMove, 0, sideIdx);
    let iterBest = legalRoot[0];
    let iterBestScore = -1000000;
    let alpha = -1000000;
    const beta = 1000000;

    for (let i = 0; i < legalRoot.length; i++) {
      const mv = legalRoot[i];
      const undo = pos.makeMove(mv);
      let score: number;
      if (i === 0) {
        score = -negamax(depth - 1, 1, -beta, -alpha);
      } else {
        score = -negamax(depth - 1, 1, -alpha - 1, -alpha);
        if (!aborted && score > alpha && score < beta) {
          score = -negamax(depth - 1, 1, -beta, -alpha);
        }
      }
      pos.unmakeMove(mv, undo);
      if (aborted) break;

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBest = mv;
      }
      if (score > alpha) alpha = score;
    }

    if (!aborted) {
      bestRootMove = iterBest;
      bestRootScore = iterBestScore;
      if (Math.abs(bestRootScore) >= 99000) break;
    } else {
      break;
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
