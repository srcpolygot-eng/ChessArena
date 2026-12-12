#pragma once
#include <stdint.h>
#include <stddef.h>

namespace h3 {

enum Color : int { WHITE = 0, BLACK = 1 };
enum PieceType : int { PAWN = 0, KNIGHT = 1, BISHOP = 2, ROOK = 3, QUEEN = 4, KING = 5, NO_PT = 6 };
enum Piece : int {
  WP = 0, WN = 1, WB = 2, WR = 3, WQ = 4, WK = 5,
  BP = 6, BN = 7, BB = 8, BR = 9, BQ = 10, BK = 11,
  NO_PIECE = 12
};

enum MoveFlag : uint32_t {
  FLAG_NORMAL = 0,
  FLAG_EP = 1,
  FLAG_CASTLE = 2,
  FLAG_PROMO_N = 4,
  FLAG_PROMO_B = 5,
  FLAG_PROMO_R = 6,
  FLAG_PROMO_Q = 7
};

constexpr uint8_t CASTLE_WK = 1;
constexpr uint8_t CASTLE_WQ = 2;
constexpr uint8_t CASTLE_BK = 4;
constexpr uint8_t CASTLE_BQ = 8;

constexpr int MAX_PLY = 128;
constexpr int MAX_MOVES = 256;

// Move encoding (32-bit):
// bits 0..5:   from (0..63)
// bits 6..11:  to (0..63)
// bits 12..15: flags (MoveFlag)
// bits 16..19: moved piece (0..11)
// bits 20..23: captured piece (0..12, 12 = none)
using Move = uint32_t;
constexpr Move MOVE_NONE = 0;

inline constexpr Move encode_move(int from, int to, uint32_t flags, int piece, int cap = NO_PIECE) {
  return uint32_t(from) | (uint32_t(to) << 6) | (flags << 12) | (uint32_t(piece) << 16) | (uint32_t(cap) << 20);
}
inline constexpr int move_from(Move m) { return int(m & 63u); }
inline constexpr int move_to(Move m) { return int((m >> 6) & 63u); }
inline constexpr uint32_t move_flags(Move m) { return (m >> 12) & 15u; }
inline constexpr int move_piece(Move m) { return int((m >> 16) & 15u); }
inline constexpr int move_cap(Move m) { return int((m >> 20) & 15u); }
inline constexpr bool is_promo(Move m) { return (move_flags(m) & 4u) != 0; }
inline constexpr int promo_pt(Move m) { return int((move_flags(m) & 3u) + KNIGHT); } // N=1, B=2, R=3, Q=4
inline constexpr bool is_capture(Move m) { return move_cap(m) != NO_PIECE; }
inline constexpr bool is_tactical(Move m) { return is_capture(m) || is_promo(m); }

inline constexpr int rank_of(int sq) { return sq >> 3; }
inline constexpr int file_of(int sq) { return sq & 7; }
inline constexpr int make_sq(int r, int f) { return (r << 3) | f; }
inline constexpr uint64_t sq_bb(int sq) { return 1ULL << sq; }

inline int lsb(uint64_t b) { return __builtin_ctzll(b); }
inline int pop_lsb(uint64_t& b) {
  int s = __builtin_ctzll(b);
  b &= b - 1;
  return s;
}
inline int popcount(uint64_t b) { return __builtin_popcountll(b); }

constexpr uint64_t FILE_A = 0x0101010101010101ULL;
constexpr uint64_t FILE_B = FILE_A << 1;
constexpr uint64_t FILE_G = FILE_A << 6;
constexpr uint64_t FILE_H = FILE_A << 7;
constexpr uint64_t FILE_AB = FILE_A | FILE_B;
constexpr uint64_t FILE_GH = FILE_G | FILE_H;

constexpr uint64_t RANK_1 = 0x00000000000000FFULL;
constexpr uint64_t RANK_2 = RANK_1 << 8;
constexpr uint64_t RANK_3 = RANK_1 << 16;
constexpr uint64_t RANK_4 = RANK_1 << 24;
constexpr uint64_t RANK_5 = RANK_1 << 32;
constexpr uint64_t RANK_6 = RANK_1 << 40;
constexpr uint64_t RANK_7 = RANK_1 << 48;
constexpr uint64_t RANK_8 = RANK_1 << 56;

constexpr uint64_t DARK_SQUARES = 0xAA55AA55AA55AA55ULL;
constexpr uint64_t LIGHT_SQUARES = ~DARK_SQUARES;

// Global precomputed tables
struct Tables {
  uint64_t pawn_attacks[2][64];
  uint64_t knight_attacks[64];
  uint64_t king_attacks[64];
  uint64_t rook_masks[64];
  uint64_t bishop_masks[64];
  uint64_t rook_magics[64];
  uint64_t bishop_magics[64];
  uint8_t rook_shifts[64];
  uint8_t bishop_shifts[64];
  uint32_t rook_offsets[64];
  uint32_t bishop_offsets[64];
  uint64_t rook_table[102400];
  uint64_t bishop_table[5248];
  uint64_t between_bb[64][64];
  uint64_t line_bb[64][64];
  uint64_t passed_mask[2][64];
  uint64_t adj_files[8];
  uint64_t file_bb[8];
  uint64_t rank_bb[8];

  uint64_t z_piece[12][64];
  uint64_t z_side;
  uint64_t z_castle[16];
  uint64_t z_ep[8];
  bool initialized = false;
};

inline Tables G_TAB;

inline uint64_t splitmix64(uint64_t& state) {
  uint64_t z = (state += 0x9e3779b97f4a7c15ULL);
  z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
  z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
  return z ^ (z >> 31);
}

inline uint64_t rook_attacks_slow(int sq, uint64_t occ) {
  uint64_t att = 0;
  int r = rank_of(sq), f = file_of(sq);
  for (int rr = r + 1; rr <= 7; rr++) { uint64_t b = sq_bb(make_sq(rr, f)); att |= b; if (occ & b) break; }
  for (int rr = r - 1; rr >= 0; rr--) { uint64_t b = sq_bb(make_sq(rr, f)); att |= b; if (occ & b) break; }
  for (int ff = f + 1; ff <= 7; ff++) { uint64_t b = sq_bb(make_sq(r, ff)); att |= b; if (occ & b) break; }
  for (int ff = f - 1; ff >= 0; ff--) { uint64_t b = sq_bb(make_sq(r, ff)); att |= b; if (occ & b) break; }
  return att;
}

inline uint64_t bishop_attacks_slow(int sq, uint64_t occ) {
  uint64_t att = 0;
  int r = rank_of(sq), f = file_of(sq);
  for (int rr = r + 1, ff = f + 1; rr <= 7 && ff <= 7; rr++, ff++) { uint64_t b = sq_bb(make_sq(rr, ff)); att |= b; if (occ & b) break; }
  for (int rr = r + 1, ff = f - 1; rr <= 7 && ff >= 0; rr++, ff--) { uint64_t b = sq_bb(make_sq(rr, ff)); att |= b; if (occ & b) break; }
  for (int rr = r - 1, ff = f + 1; rr >= 0 && ff <= 7; rr--, ff++) { uint64_t b = sq_bb(make_sq(rr, ff)); att |= b; if (occ & b) break; }
  for (int rr = r - 1, ff = f - 1; rr >= 0 && ff >= 0; rr--, ff--) { uint64_t b = sq_bb(make_sq(rr, ff)); att |= b; if (occ & b) break; }
  return att;
}

inline uint64_t rook_attacks(int sq, uint64_t occ) {
  uint64_t idx = ((occ & G_TAB.rook_masks[sq]) * G_TAB.rook_magics[sq]) >> G_TAB.rook_shifts[sq];
  return G_TAB.rook_table[G_TAB.rook_offsets[sq] + idx];
}

inline uint64_t bishop_attacks(int sq, uint64_t occ) {
  uint64_t idx = ((occ & G_TAB.bishop_masks[sq]) * G_TAB.bishop_magics[sq]) >> G_TAB.bishop_shifts[sq];
  return G_TAB.bishop_table[G_TAB.bishop_offsets[sq] + idx];
}

inline uint64_t queen_attacks(int sq, uint64_t occ) {
  return rook_attacks(sq, occ) | bishop_attacks(sq, occ);
}

inline void init_tables() {
  if (G_TAB.initialized) return;

  for (int i = 0; i < 8; i++) {
    G_TAB.file_bb[i] = FILE_A << i;
    G_TAB.rank_bb[i] = RANK_1 << (i * 8);
  }
  for (int f = 0; f < 8; f++) {
    G_TAB.adj_files[f] = (f > 0 ? G_TAB.file_bb[f - 1] : 0ULL) | (f < 7 ? G_TAB.file_bb[f + 1] : 0ULL);
  }

  for (int sq = 0; sq < 64; sq++) {
    uint64_t b = sq_bb(sq);
    int r = rank_of(sq), f = file_of(sq);

    // Pawns
    G_TAB.pawn_attacks[WHITE][sq] = ((b << 7) & ~FILE_H) | ((b << 9) & ~FILE_A);
    G_TAB.pawn_attacks[BLACK][sq] = ((b >> 9) & ~FILE_H) | ((b >> 7) & ~FILE_A);

    // Knights
    uint64_t kn = 0;
    kn |= (b << 17) & ~FILE_A;
    kn |= (b << 15) & ~FILE_H;
    kn |= (b << 10) & ~FILE_AB;
    kn |= (b << 6)  & ~FILE_GH;
    kn |= (b >> 17) & ~FILE_H;
    kn |= (b >> 15) & ~FILE_A;
    kn |= (b >> 10) & ~FILE_GH;
    kn |= (b >> 6)  & ~FILE_AB;
    G_TAB.knight_attacks[sq] = kn;

    // King
    uint64_t kg = ((b << 1) & ~FILE_A) | ((b >> 1) & ~FILE_H) | (b << 8) | (b >> 8);
    kg |= ((b << 9) & ~FILE_A) | ((b << 7) & ~FILE_H) | ((b >> 7) & ~FILE_A) | ((b >> 9) & ~FILE_H);
    G_TAB.king_attacks[sq] = kg;

    // Passed pawn masks
    uint64_t f_span = G_TAB.file_bb[f] | G_TAB.adj_files[f];
    uint64_t w_ahead = 0, b_ahead = 0;
    for (int rr = r + 1; rr < 8; rr++) w_ahead |= G_TAB.rank_bb[rr];
    for (int rr = r - 1; rr >= 0; rr--) b_ahead |= G_TAB.rank_bb[rr];
    G_TAB.passed_mask[WHITE][sq] = f_span & w_ahead;
    G_TAB.passed_mask[BLACK][sq] = f_span & b_ahead;

    // Magic masks
    uint64_t rm = 0;
    for (int rr = r + 1; rr <= 6; rr++) rm |= sq_bb(make_sq(rr, f));
    for (int rr = r - 1; rr >= 1; rr--) rm |= sq_bb(make_sq(rr, f));
    for (int ff = f + 1; ff <= 6; ff++) rm |= sq_bb(make_sq(r, ff));
    for (int ff = f - 1; ff >= 1; ff--) rm |= sq_bb(make_sq(r, ff));
    G_TAB.rook_masks[sq] = rm;

    uint64_t bm = 0;
    for (int rr = r + 1, ff = f + 1; rr <= 6 && ff <= 6; rr++, ff++) bm |= sq_bb(make_sq(rr, ff));
    for (int rr = r + 1, ff = f - 1; rr <= 6 && ff >= 1; rr++, ff--) bm |= sq_bb(make_sq(rr, ff));
    for (int rr = r - 1, ff = f + 1; rr >= 1 && ff <= 6; rr--, ff++) bm |= sq_bb(make_sq(rr, ff));
    for (int rr = r - 1, ff = f - 1; rr >= 1 && ff >= 1; rr--, ff--) bm |= sq_bb(make_sq(rr, ff));
    G_TAB.bishop_masks[sq] = bm;
  }

  // Deterministic magic generation (fast < 4ms total)
  uint64_t rng = 0x123456789abcdef0ULL;
  uint64_t occ_buf[4096];
  uint64_t att_buf[4096];
  uint64_t used_buf[4096];

  uint32_t r_off = 0, b_off = 0;
  for (int sq = 0; sq < 64; sq++) {
    // Rook magic
    {
      uint64_t mask = G_TAB.rook_masks[sq];
      int bits = popcount(mask);
      int n = 1 << bits;
      G_TAB.rook_shifts[sq] = uint8_t(64 - bits);
      G_TAB.rook_offsets[sq] = r_off;

      for (int i = 0; i < n; i++) {
        uint64_t occ = 0;
        uint64_t tmp = mask;
        for (int b = 0; b < bits; b++) {
          int s = pop_lsb(tmp);
          if (i & (1 << b)) occ |= sq_bb(s);
        }
        occ_buf[i] = occ;
        att_buf[i] = rook_attacks_slow(sq, occ);
      }

      while (true) {
        uint64_t magic = splitmix64(rng) & splitmix64(rng) & splitmix64(rng);
        if (popcount((mask * magic) & 0xFF00000000000000ULL) < 6) continue;
        for (int i = 0; i < n; i++) used_buf[i] = ~0ULL;
        bool fail = false;
        for (int i = 0; i < n; i++) {
          uint32_t idx = uint32_t((occ_buf[i] * magic) >> (64 - bits));
          if (used_buf[idx] == ~0ULL) {
            used_buf[idx] = att_buf[i];
          } else if (used_buf[idx] != att_buf[i]) {
            fail = true;
            break;
          }
        }
        if (!fail) {
          G_TAB.rook_magics[sq] = magic;
          for (int i = 0; i < n; i++) G_TAB.rook_table[r_off + i] = used_buf[i];
          r_off += uint32_t(n);
          break;
        }
      }
    }

    // Bishop magic
    {
      uint64_t mask = G_TAB.bishop_masks[sq];
      int bits = popcount(mask);
      int n = 1 << bits;
      G_TAB.bishop_shifts[sq] = uint8_t(64 - bits);
      G_TAB.bishop_offsets[sq] = b_off;

      for (int i = 0; i < n; i++) {
        uint64_t occ = 0;
        uint64_t tmp = mask;
        for (int b = 0; b < bits; b++) {
          int s = pop_lsb(tmp);
          if (i & (1 << b)) occ |= sq_bb(s);
        }
        occ_buf[i] = occ;
        att_buf[i] = bishop_attacks_slow(sq, occ);
      }

      while (true) {
        uint64_t magic = splitmix64(rng) & splitmix64(rng) & splitmix64(rng);
        if (popcount((mask * magic) & 0xFF00000000000000ULL) < 6) continue;
        for (int i = 0; i < n; i++) used_buf[i] = ~0ULL;
        bool fail = false;
        for (int i = 0; i < n; i++) {
          uint32_t idx = uint32_t((occ_buf[i] * magic) >> (64 - bits));
          if (used_buf[idx] == ~0ULL) {
            used_buf[idx] = att_buf[i];
          } else if (used_buf[idx] != att_buf[i]) {
            fail = true;
            break;
          }
        }
        if (!fail) {
          G_TAB.bishop_magics[sq] = magic;
          for (int i = 0; i < n; i++) G_TAB.bishop_table[b_off + i] = used_buf[i];
          b_off += uint32_t(n);
          break;
        }
      }
    }
  }

  // Between and Line bitboards
  for (int s1 = 0; s1 < 64; s1++) {
    for (int s2 = 0; s2 < 64; s2++) {
      G_TAB.between_bb[s1][s2] = 0;
      G_TAB.line_bb[s1][s2] = 0;
      if (s1 == s2) continue;
      if (rook_attacks_slow(s1, 0) & sq_bb(s2)) {
        G_TAB.line_bb[s1][s2] = (rook_attacks_slow(s1, 0) & rook_attacks_slow(s2, 0)) | sq_bb(s1) | sq_bb(s2);
        G_TAB.between_bb[s1][s2] = rook_attacks_slow(s1, sq_bb(s2)) & rook_attacks_slow(s2, sq_bb(s1));
      } else if (bishop_attacks_slow(s1, 0) & sq_bb(s2)) {
        G_TAB.line_bb[s1][s2] = (bishop_attacks_slow(s1, 0) & bishop_attacks_slow(s2, 0)) | sq_bb(s1) | sq_bb(s2);
        G_TAB.between_bb[s1][s2] = bishop_attacks_slow(s1, sq_bb(s2)) & bishop_attacks_slow(s2, sq_bb(s1));
      }
    }
  }

  // Zobrist keys
  uint64_t zrng = 0x5555555555555555ULL;
  for (int p = 0; p < 12; p++) {
    for (int sq = 0; sq < 64; sq++) {
      G_TAB.z_piece[p][sq] = splitmix64(zrng);
    }
  }
  G_TAB.z_side = splitmix64(zrng);
  for (int i = 0; i < 16; i++) G_TAB.z_castle[i] = splitmix64(zrng);
  for (int i = 0; i < 8; i++) G_TAB.z_ep[i] = splitmix64(zrng);

  G_TAB.initialized = true;
}

struct Undo {
  uint64_t hash;
  uint64_t pawn_hash;
  uint8_t castling;
  int8_t ep_sq;
  uint8_t halfmove;
  uint8_t cap_piece;
  Move last_move;
};

struct Position {
  uint64_t pieces[2][6];
  uint64_t occ[2];
  uint64_t occ_all;
  uint8_t board[64];
  int side;
  uint8_t castling;
  int8_t ep_sq;
  uint8_t halfmove;
  int king_sq[2];
  int castle_rook_sq[4]; // 0=WK, 1=WQ, 2=BK, 3=BQ
  uint64_t castle_path_mask[4]; // squares that must be empty (excluding king/rook squares handled cleanly)
  uint64_t hash;
  uint64_t pawn_hash;

  void clear() {
    for (int c = 0; c < 2; c++) {
      occ[c] = 0;
      for (int pt = 0; pt < 6; pt++) pieces[c][pt] = 0;
    }
    occ_all = 0;
    for (int i = 0; i < 64; i++) board[i] = NO_PIECE;
    side = WHITE;
    castling = 0;
    ep_sq = -1;
    halfmove = 0;
    king_sq[0] = 4;
    king_sq[1] = 60;
    castle_rook_sq[0] = 7;
    castle_rook_sq[1] = 0;
    castle_rook_sq[2] = 63;
    castle_rook_sq[3] = 56;
    hash = 0;
    pawn_hash = 0;
  }

  inline void put_piece(int pc, int sq) {
    int c = pc >= 6 ? BLACK : WHITE;
    int pt = pc >= 6 ? pc - 6 : pc;
    uint64_t b = sq_bb(sq);
    pieces[c][pt] |= b;
    occ[c] |= b;
    occ_all |= b;
    board[sq] = uint8_t(pc);
    if (pt == KING) king_sq[c] = sq;
  }

  inline void remove_piece(int pc, int sq) {
    int c = pc >= 6 ? BLACK : WHITE;
    int pt = pc >= 6 ? pc - 6 : pc;
    uint64_t b = sq_bb(sq);
    pieces[c][pt] &= ~b;
    occ[c] &= ~b;
    occ_all &= ~b;
    board[sq] = NO_PIECE;
  }

  bool load_fen(const char* fen) {
    init_tables();
    clear();
    if (!fen) return false;
    const char* p = fen;
    while (*p == ' ') p++;

    int r = 7, f = 0;
    while (*p && *p != ' ') {
      char ch = *p++;
      if (ch == '/') {
        r--;
        f = 0;
        if (r < 0) return false;
      } else if (ch >= '1' && ch <= '8') {
        f += ch - '0';
      } else {
        if (f > 7 || r < 0) return false;
        int sq = make_sq(r, f);
        int pc = NO_PIECE;
        switch (ch) {
          case 'P': pc = WP; break; case 'N': pc = WN; break; case 'B': pc = WB; break;
          case 'R': pc = WR; break; case 'Q': pc = WQ; break; case 'K': pc = WK; break;
          case 'p': pc = BP; break; case 'n': pc = BN; break; case 'b': pc = BB; break;
          case 'r': pc = BR; break; case 'q': pc = BQ; break; case 'k': pc = BK; break;
          default: return false;
        }
        put_piece(pc, sq);
        f++;
      }
    }
    if (r != 0) return false;

    while (*p == ' ') p++;
    if (*p == 'w') side = WHITE;
    else if (*p == 'b') side = BLACK;
    else return false;
    while (*p && *p != ' ') p++;
    while (*p == ' ') p++;

    // Castling (supports standard KQkq and Shredder/Chess960)
    if (*p == '-') {
      p++;
    } else {
      while (*p && *p != ' ') {
        char ch = *p++;
        if (ch == 'K') {
          castling |= CASTLE_WK;
          for (int ff = file_of(king_sq[WHITE]) + 1; ff < 8; ff++) {
            if (board[ff] == WR) { castle_rook_sq[0] = ff; break; }
          }
        } else if (ch == 'Q') {
          castling |= CASTLE_WQ;
          for (int ff = file_of(king_sq[WHITE]) - 1; ff >= 0; ff--) {
            if (board[ff] == WR) { castle_rook_sq[1] = ff; break; }
          }
        } else if (ch == 'k') {
          castling |= CASTLE_BK;
          for (int ff = file_of(king_sq[BLACK]) + 1; ff < 8; ff++) {
            if (board[56 + ff] == BR) { castle_rook_sq[2] = 56 + ff; break; }
          }
        } else if (ch == 'q') {
          castling |= CASTLE_BQ;
          for (int ff = file_of(king_sq[BLACK]) - 1; ff >= 0; ff--) {
            if (board[56 + ff] == BR) { castle_rook_sq[3] = 56 + ff; break; }
          }
        } else if (ch >= 'A' && ch <= 'H') {
          int ff = ch - 'A';
          if (ff > file_of(king_sq[WHITE])) {
            castling |= CASTLE_WK;
            castle_rook_sq[0] = ff;
          } else {
            castling |= CASTLE_WQ;
            castle_rook_sq[1] = ff;
          }
        } else if (ch >= 'a' && ch <= 'h') {
          int ff = ch - 'a';
          if (ff > file_of(king_sq[BLACK])) {
            castling |= CASTLE_BK;
            castle_rook_sq[2] = 56 + ff;
          } else {
            castling |= CASTLE_BQ;
            castle_rook_sq[3] = 56 + ff;
          }
        }
      }
    }

    while (*p == ' ') p++;
    if (*p && *p != '-') {
      if (p[0] >= 'a' && p[0] <= 'h' && p[1] >= '1' && p[1] <= '8') {
        ep_sq = int8_t(make_sq(p[1] - '1', p[0] - 'a'));
      }
    }
    while (*p && *p != ' ') p++;
    while (*p == ' ') p++;

    halfmove = 0;
    while (*p >= '0' && *p <= '9') {
      int v = halfmove * 10 + (*p - '0');
      halfmove = uint8_t(v > 250 ? 250 : v);
      p++;
    }

    recompute_hashes();
    return true;
  }

  void recompute_hashes() {
    uint64_t h = 0;
    uint64_t ph = 0;
    for (int sq = 0; sq < 64; sq++) {
      int pc = board[sq];
      if (pc != NO_PIECE) {
        h ^= G_TAB.z_piece[pc][sq];
        if (pc == WP || pc == BP) ph ^= G_TAB.z_piece[pc][sq];
      }
    }
    if (side == BLACK) h ^= G_TAB.z_side;
    h ^= G_TAB.z_castle[castling];
    if (ep_sq >= 0) h ^= G_TAB.z_ep[file_of(ep_sq)];
    hash = h;
    pawn_hash = ph;
  }

  inline bool is_attacked_by(int sq, int by_side, uint64_t custom_occ) const {
    if (G_TAB.pawn_attacks[by_side ^ 1][sq] & pieces[by_side][PAWN]) return true;
    if (G_TAB.knight_attacks[sq] & pieces[by_side][KNIGHT]) return true;
    if (G_TAB.king_attacks[sq] & pieces[by_side][KING]) return true;
    uint64_t bq = pieces[by_side][BISHOP] | pieces[by_side][QUEEN];
    if (bishop_attacks(sq, custom_occ) & bq) return true;
    uint64_t rq = pieces[by_side][ROOK] | pieces[by_side][QUEEN];
    if (rook_attacks(sq, custom_occ) & rq) return true;
    return false;
  }

  inline bool is_attacked_by(int sq, int by_side) const {
    return is_attacked_by(sq, by_side, occ_all);
  }

  inline uint64_t attackers_to(int sq, uint64_t occ_mask) const {
    return (G_TAB.pawn_attacks[BLACK][sq] & pieces[WHITE][PAWN])
         | (G_TAB.pawn_attacks[WHITE][sq] & pieces[BLACK][PAWN])
         | (G_TAB.knight_attacks[sq] & (pieces[WHITE][KNIGHT] | pieces[BLACK][KNIGHT]))
         | (G_TAB.king_attacks[sq] & (pieces[WHITE][KING] | pieces[BLACK][KING]))
         | (bishop_attacks(sq, occ_mask) & (pieces[WHITE][BISHOP] | pieces[BLACK][BISHOP] | pieces[WHITE][QUEEN] | pieces[BLACK][QUEEN]))
         | (rook_attacks(sq, occ_mask) & (pieces[WHITE][ROOK] | pieces[BLACK][ROOK] | pieces[WHITE][QUEEN] | pieces[BLACK][QUEEN]));
  }

  inline bool in_check(int s) const {
    return is_attacked_by(king_sq[s], s ^ 1);
  }

  // Returns true if side has non-pawn material (for NMP zugzwang guard)
  inline bool has_non_pawn_material(int s) const {
    return (pieces[s][KNIGHT] | pieces[s][BISHOP] | pieces[s][ROOK] | pieces[s][QUEEN]) != 0;
  }

  inline bool is_insufficient_material() const {
    if (pieces[WHITE][PAWN] | pieces[BLACK][PAWN] | pieces[WHITE][ROOK] | pieces[BLACK][ROOK] | pieces[WHITE][QUEEN] | pieces[BLACK][QUEEN]) {
      return false;
    }
    int wn = popcount(pieces[WHITE][KNIGHT]);
    int wb = popcount(pieces[WHITE][BISHOP]);
    int bn = popcount(pieces[BLACK][KNIGHT]);
    int bb = popcount(pieces[BLACK][BISHOP]);
    int w_min = wn + wb;
    int b_min = bn + bb;
    if (w_min == 0 && b_min == 0) return true;
    if ((w_min == 1 && b_min == 0) || (w_min == 0 && b_min == 1)) return true;
    if (w_min == 1 && b_min == 1 && wb == 1 && bb == 1) {
      bool w_light = (pieces[WHITE][BISHOP] & LIGHT_SQUARES) != 0;
      bool b_light = (pieces[BLACK][BISHOP] & LIGHT_SQUARES) != 0;
      if (w_light == b_light) return true;
    }
    return false;
  }

  void make_move(Move m, Undo& u) {
    u.hash = hash;
    u.pawn_hash = pawn_hash;
    u.castling = castling;
    u.ep_sq = ep_sq;
    u.halfmove = halfmove;
    u.cap_piece = uint8_t(move_cap(m));
    u.last_move = m;

    int from = move_from(m);
    int to = move_to(m);
    uint32_t flags = move_flags(m);
    int pc = move_piece(m);
    int cap = move_cap(m);
    int us = side;
    int them = us ^ 1;
    int pt = pc >= 6 ? pc - 6 : pc;

    uint64_t h = hash;
    uint64_t ph = pawn_hash;
    if (ep_sq >= 0) h ^= G_TAB.z_ep[file_of(ep_sq)];
    h ^= G_TAB.z_castle[castling];

    halfmove = (pt == PAWN || cap != NO_PIECE) ? 0 : uint8_t(halfmove + 1);
    ep_sq = -1;

    if (flags == FLAG_CASTLE) {
      int k_to = to;
      int r_from = (to > from) ? castle_rook_sq[us * 2] : castle_rook_sq[us * 2 + 1];
      int r_to = (to > from) ? make_sq(rank_of(from), 5) : make_sq(rank_of(from), 3);
      int rk_pc = us * 6 + ROOK;
      remove_piece(pc, from);
      remove_piece(rk_pc, r_from);
      put_piece(pc, k_to);
      put_piece(rk_pc, r_to);
      h ^= G_TAB.z_piece[pc][from] ^ G_TAB.z_piece[pc][k_to];
      h ^= G_TAB.z_piece[rk_pc][r_from] ^ G_TAB.z_piece[rk_pc][r_to];
    } else {
      remove_piece(pc, from);
      h ^= G_TAB.z_piece[pc][from];
      if (pt == PAWN) ph ^= G_TAB.z_piece[pc][from];

      if (flags == FLAG_EP) {
        int cap_sq = us == WHITE ? to - 8 : to + 8;
        int ep_pc = them * 6 + PAWN;
        remove_piece(ep_pc, cap_sq);
        h ^= G_TAB.z_piece[ep_pc][cap_sq];
        ph ^= G_TAB.z_piece[ep_pc][cap_sq];
      } else if (cap != NO_PIECE) {
        remove_piece(cap, to);
        h ^= G_TAB.z_piece[cap][to];
        if (cap == WP || cap == BP) ph ^= G_TAB.z_piece[cap][to];
      }

      int placed = is_promo(m) ? (us * 6 + promo_pt(m)) : pc;
      put_piece(placed, to);
      h ^= G_TAB.z_piece[placed][to];
      if (placed == WP || placed == BP) ph ^= G_TAB.z_piece[placed][to];

      if (pt == PAWN && ((from ^ to) == 16)) {
        int ep = (from + to) >> 1;
        // Only set ep_sq if an enemy pawn can actually capture en passant (keeps Zobrist canonical!)
        if (G_TAB.pawn_attacks[us][ep] & pieces[them][PAWN]) {
          ep_sq = int8_t(ep);
          h ^= G_TAB.z_ep[file_of(ep)];
        }
      }
    }

    if (castling) {
      if (from == king_sq[WHITE] && pt == KING && us == WHITE) castling &= ~(CASTLE_WK | CASTLE_WQ);
      if (from == king_sq[BLACK] && pt == KING && us == BLACK) castling &= ~(CASTLE_BK | CASTLE_BQ);
      if (pt == KING) {
        castling &= (us == WHITE) ? ~(CASTLE_WK | CASTLE_WQ) : ~(CASTLE_BK | CASTLE_BQ);
      }
      if (from == castle_rook_sq[0] || to == castle_rook_sq[0]) castling &= ~CASTLE_WK;
      if (from == castle_rook_sq[1] || to == castle_rook_sq[1]) castling &= ~CASTLE_WQ;
      if (from == castle_rook_sq[2] || to == castle_rook_sq[2]) castling &= ~CASTLE_BK;
      if (from == castle_rook_sq[3] || to == castle_rook_sq[3]) castling &= ~CASTLE_BQ;
    }

    h ^= G_TAB.z_castle[castling];
    side = them;
    h ^= G_TAB.z_side;
    hash = h;
    pawn_hash = ph;
  }

  void unmake_move(Move m, const Undo& u) {
    side ^= 1;
    int us = side;
    int them = us ^ 1;
    int from = move_from(m);
    int to = move_to(m);
    uint32_t flags = move_flags(m);
    int pc = move_piece(m);

    if (flags == FLAG_CASTLE) {
      int r_from = (to > from) ? castle_rook_sq[us * 2] : castle_rook_sq[us * 2 + 1];
      int r_to = (to > from) ? make_sq(rank_of(from), 5) : make_sq(rank_of(from), 3);
      int rk_pc = us * 6 + ROOK;
      remove_piece(pc, to);
      remove_piece(rk_pc, r_to);
      put_piece(pc, from);
      put_piece(rk_pc, r_from);
    } else {
      int placed = is_promo(m) ? (us * 6 + promo_pt(m)) : pc;
      remove_piece(placed, to);
      put_piece(pc, from);

      if (flags == FLAG_EP) {
        int cap_sq = us == WHITE ? to - 8 : to + 8;
        put_piece(them * 6 + PAWN, cap_sq);
      } else if (u.cap_piece != NO_PIECE) {
        put_piece(u.cap_piece, to);
      }
    }

    hash = u.hash;
    pawn_hash = u.pawn_hash;
    castling = u.castling;
    ep_sq = u.ep_sq;
    halfmove = u.halfmove;
  }

  void make_null_move(Undo& u) {
    u.hash = hash;
    u.pawn_hash = pawn_hash;
    u.castling = castling;
    u.ep_sq = ep_sq;
    u.halfmove = halfmove;
    u.cap_piece = NO_PIECE;
    u.last_move = MOVE_NONE;
    if (ep_sq >= 0) hash ^= G_TAB.z_ep[file_of(ep_sq)];
    ep_sq = -1;
    halfmove++;
    side ^= 1;
    hash ^= G_TAB.z_side;
  }

  void unmake_null_move(const Undo& u) {
    side ^= 1;
    hash = u.hash;
    pawn_hash = u.pawn_hash;
    castling = u.castling;
    ep_sq = u.ep_sq;
    halfmove = u.halfmove;
  }

  // Generate pseudo-legal moves (or tactical-only for quiescence)
  int generate_moves(Move* out, bool tactical_only = false) const {
    int count = 0;
    const int us = side;
    const int them = us ^ 1;
    const uint64_t their_occ = occ[them];
    const uint64_t empty = ~occ_all;

    // 1. Pawns
    uint64_t pawns = pieces[us][PAWN];
    const int my_pawn = us * 6 + PAWN;
    const uint64_t promo_rank = us == WHITE ? RANK_8 : RANK_1;
    const uint64_t double_rank = us == WHITE ? RANK_3 : RANK_6;

    if (us == WHITE) {
      uint64_t push1 = (pawns << 8) & empty;
      uint64_t promo_p = push1 & promo_rank;
      uint64_t quiet_p = push1 & ~promo_rank;

      while (promo_p) {
        int to = pop_lsb(promo_p);
        out[count++] = encode_move(to - 8, to, FLAG_PROMO_Q, my_pawn);
        out[count++] = encode_move(to - 8, to, FLAG_PROMO_N, my_pawn);
        out[count++] = encode_move(to - 8, to, FLAG_PROMO_R, my_pawn);
        out[count++] = encode_move(to - 8, to, FLAG_PROMO_B, my_pawn);
      }
      if (!tactical_only) {
        uint64_t push2 = ((quiet_p & double_rank) << 8) & empty;
        while (quiet_p) {
          int to = pop_lsb(quiet_p);
          out[count++] = encode_move(to - 8, to, FLAG_NORMAL, my_pawn);
        }
        while (push2) {
          int to = pop_lsb(push2);
          out[count++] = encode_move(to - 16, to, FLAG_NORMAL, my_pawn);
        }
      }

      uint64_t capL = ((pawns << 7) & ~FILE_H) & their_occ;
      uint64_t capR = ((pawns << 9) & ~FILE_A) & their_occ;
      while (capL) {
        int to = pop_lsb(capL);
        int cap = board[to];
        if (sq_bb(to) & promo_rank) {
          out[count++] = encode_move(to - 7, to, FLAG_PROMO_Q, my_pawn, cap);
          out[count++] = encode_move(to - 7, to, FLAG_PROMO_N, my_pawn, cap);
          out[count++] = encode_move(to - 7, to, FLAG_PROMO_R, my_pawn, cap);
          out[count++] = encode_move(to - 7, to, FLAG_PROMO_B, my_pawn, cap);
        } else {
          out[count++] = encode_move(to - 7, to, FLAG_NORMAL, my_pawn, cap);
        }
      }
      while (capR) {
        int to = pop_lsb(capR);
        int cap = board[to];
        if (sq_bb(to) & promo_rank) {
          out[count++] = encode_move(to - 9, to, FLAG_PROMO_Q, my_pawn, cap);
          out[count++] = encode_move(to - 9, to, FLAG_PROMO_N, my_pawn, cap);
          out[count++] = encode_move(to - 9, to, FLAG_PROMO_R, my_pawn, cap);
          out[count++] = encode_move(to - 9, to, FLAG_PROMO_B, my_pawn, cap);
        } else {
          out[count++] = encode_move(to - 9, to, FLAG_NORMAL, my_pawn, cap);
        }
      }
    } else {
      uint64_t push1 = (pawns >> 8) & empty;
      uint64_t promo_p = push1 & promo_rank;
      uint64_t quiet_p = push1 & ~promo_rank;

      while (promo_p) {
        int to = pop_lsb(promo_p);
        out[count++] = encode_move(to + 8, to, FLAG_PROMO_Q, my_pawn);
        out[count++] = encode_move(to + 8, to, FLAG_PROMO_N, my_pawn);
        out[count++] = encode_move(to + 8, to, FLAG_PROMO_R, my_pawn);
        out[count++] = encode_move(to + 8, to, FLAG_PROMO_B, my_pawn);
      }
      if (!tactical_only) {
        uint64_t push2 = ((quiet_p & double_rank) >> 8) & empty;
        while (quiet_p) {
          int to = pop_lsb(quiet_p);
          out[count++] = encode_move(to + 8, to, FLAG_NORMAL, my_pawn);
        }
        while (push2) {
          int to = pop_lsb(push2);
          out[count++] = encode_move(to + 16, to, FLAG_NORMAL, my_pawn);
        }
      }

      uint64_t capL = ((pawns >> 9) & ~FILE_H) & their_occ;
      uint64_t capR = ((pawns >> 7) & ~FILE_A) & their_occ;
      while (capL) {
        int to = pop_lsb(capL);
        int cap = board[to];
        if (sq_bb(to) & promo_rank) {
          out[count++] = encode_move(to + 9, to, FLAG_PROMO_Q, my_pawn, cap);
          out[count++] = encode_move(to + 9, to, FLAG_PROMO_N, my_pawn, cap);
          out[count++] = encode_move(to + 9, to, FLAG_PROMO_R, my_pawn, cap);
          out[count++] = encode_move(to + 9, to, FLAG_PROMO_B, my_pawn, cap);
        } else {
          out[count++] = encode_move(to + 9, to, FLAG_NORMAL, my_pawn, cap);
        }
      }
      while (capR) {
        int to = pop_lsb(capR);
        int cap = board[to];
        if (sq_bb(to) & promo_rank) {
          out[count++] = encode_move(to + 7, to, FLAG_PROMO_Q, my_pawn, cap);
          out[count++] = encode_move(to + 7, to, FLAG_PROMO_N, my_pawn, cap);
          out[count++] = encode_move(to + 7, to, FLAG_PROMO_R, my_pawn, cap);
          out[count++] = encode_move(to + 7, to, FLAG_PROMO_B, my_pawn, cap);
        } else {
          out[count++] = encode_move(to + 7, to, FLAG_NORMAL, my_pawn, cap);
        }
      }
    }

    if (ep_sq >= 0) {
      uint64_t ep_att = G_TAB.pawn_attacks[them][ep_sq] & pawns;
      int cap_p = them * 6 + PAWN;
      while (ep_att) {
        int from = pop_lsb(ep_att);
        out[count++] = encode_move(from, ep_sq, FLAG_EP, my_pawn, cap_p);
      }
    }

    const uint64_t targets = tactical_only ? their_occ : ~occ[us];

    // 2. Knights
    uint64_t knights = pieces[us][KNIGHT];
    int my_kn = us * 6 + KNIGHT;
    while (knights) {
      int from = pop_lsb(knights);
      uint64_t att = G_TAB.knight_attacks[from] & targets;
      while (att) {
        int to = pop_lsb(att);
        out[count++] = encode_move(from, to, FLAG_NORMAL, my_kn, board[to]);
      }
    }

    // 3. Bishops
    uint64_t bishops = pieces[us][BISHOP];
    int my_bi = us * 6 + BISHOP;
    while (bishops) {
      int from = pop_lsb(bishops);
      uint64_t att = bishop_attacks(from, occ_all) & targets;
      while (att) {
        int to = pop_lsb(att);
        out[count++] = encode_move(from, to, FLAG_NORMAL, my_bi, board[to]);
      }
    }

    // 4. Rooks
    uint64_t rooks = pieces[us][ROOK];
    int my_rk = us * 6 + ROOK;
    while (rooks) {
      int from = pop_lsb(rooks);
      uint64_t att = rook_attacks(from, occ_all) & targets;
      while (att) {
        int to = pop_lsb(att);
        out[count++] = encode_move(from, to, FLAG_NORMAL, my_rk, board[to]);
      }
    }

    // 5. Queens
    uint64_t queens = pieces[us][QUEEN];
    int my_qn = us * 6 + QUEEN;
    while (queens) {
      int from = pop_lsb(queens);
      uint64_t att = queen_attacks(from, occ_all) & targets;
      while (att) {
        int to = pop_lsb(att);
        out[count++] = encode_move(from, to, FLAG_NORMAL, my_qn, board[to]);
      }
    }

    // 6. King
    int ksq = king_sq[us];
    int my_kg = us * 6 + KING;
    uint64_t katt = G_TAB.king_attacks[ksq] & targets;
    while (katt) {
      int to = pop_lsb(katt);
      out[count++] = encode_move(ksq, to, FLAG_NORMAL, my_kg, board[to]);
    }

    // Castling (handles standard and Chess960 cleanly)
    if (!tactical_only && !in_check(us)) {
      int r_base = us * 56;
      if (us == WHITE) {
        if (castling & CASTLE_WK) {
          int rf = castle_rook_sq[0];
          int k_to = r_base + 6;
          int r_to = r_base + 5;
          uint64_t occ_no_kr = occ_all ^ sq_bb(ksq) ^ sq_bb(rf);
          uint64_t path = G_TAB.between_bb[ksq][k_to] | G_TAB.between_bb[rf][r_to] | sq_bb(k_to) | sq_bb(r_to);
          if ((occ_no_kr & path) == 0 && board[rf] == WR) {
            bool ok = true;
            uint64_t k_pass = G_TAB.between_bb[ksq][k_to] | sq_bb(k_to);
            while (k_pass) {
              int s = pop_lsb(k_pass);
              if (is_attacked_by(s, BLACK)) { ok = false; break; }
            }
            if (ok) out[count++] = encode_move(ksq, k_to, FLAG_CASTLE, my_kg);
          }
        }
        if (castling & CASTLE_WQ) {
          int rf = castle_rook_sq[1];
          int k_to = r_base + 2;
          int r_to = r_base + 3;
          uint64_t occ_no_kr = occ_all ^ sq_bb(ksq) ^ sq_bb(rf);
          uint64_t path = G_TAB.between_bb[ksq][k_to] | G_TAB.between_bb[rf][r_to] | sq_bb(k_to) | sq_bb(r_to);
          if ((occ_no_kr & path) == 0 && board[rf] == WR) {
            bool ok = true;
            uint64_t k_pass = G_TAB.between_bb[ksq][k_to] | sq_bb(k_to);
            while (k_pass) {
              int s = pop_lsb(k_pass);
              if (is_attacked_by(s, BLACK)) { ok = false; break; }
            }
            if (ok) out[count++] = encode_move(ksq, k_to, FLAG_CASTLE, my_kg);
          }
        }
      } else {
        if (castling & CASTLE_BK) {
          int rf = castle_rook_sq[2];
          int k_to = r_base + 6;
          int r_to = r_base + 5;
          uint64_t occ_no_kr = occ_all ^ sq_bb(ksq) ^ sq_bb(rf);
          uint64_t path = G_TAB.between_bb[ksq][k_to] | G_TAB.between_bb[rf][r_to] | sq_bb(k_to) | sq_bb(r_to);
          if ((occ_no_kr & path) == 0 && board[rf] == BR) {
            bool ok = true;
            uint64_t k_pass = G_TAB.between_bb[ksq][k_to] | sq_bb(k_to);
            while (k_pass) {
              int s = pop_lsb(k_pass);
              if (is_attacked_by(s, WHITE)) { ok = false; break; }
            }
            if (ok) out[count++] = encode_move(ksq, k_to, FLAG_CASTLE, my_kg);
          }
        }
        if (castling & CASTLE_BQ) {
          int rf = castle_rook_sq[3];
          int k_to = r_base + 2;
          int r_to = r_base + 3;
          uint64_t occ_no_kr = occ_all ^ sq_bb(ksq) ^ sq_bb(rf);
          uint64_t path = G_TAB.between_bb[ksq][k_to] | G_TAB.between_bb[rf][r_to] | sq_bb(k_to) | sq_bb(r_to);
          if ((occ_no_kr & path) == 0 && board[rf] == BR) {
            bool ok = true;
            uint64_t k_pass = G_TAB.between_bb[ksq][k_to] | sq_bb(k_to);
            while (k_pass) {
              int s = pop_lsb(k_pass);
              if (is_attacked_by(s, WHITE)) { ok = false; break; }
            }
            if (ok) out[count++] = encode_move(ksq, k_to, FLAG_CASTLE, my_kg);
          }
        }
      }
    }

    return count;
  }

  // Static Exchange Evaluation (SEE)
  bool see_ge(Move m, int threshold) const {
    if (move_flags(m) == FLAG_EP || move_flags(m) == FLAG_CASTLE) return threshold <= 0;
    static constexpr int SEE_V[7] = {100, 320, 330, 500, 950, 20000, 0};

    int from = move_from(m);
    int to = move_to(m);
    int cap = move_cap(m);
    int next_pt = is_promo(m) ? promo_pt(m) : (move_piece(m) % 6);

    int swap = (cap == NO_PIECE ? 0 : SEE_V[cap % 6]) - threshold;
    if (is_promo(m)) swap += SEE_V[next_pt] - SEE_V[PAWN];
    if (swap < 0) return false;

    swap = SEE_V[next_pt] - swap;
    if (swap <= 0) return true;

    uint64_t occ_m = (occ_all ^ sq_bb(from)) | sq_bb(to);
    uint64_t attackers = attackers_to(to, occ_m) & occ_m;
    uint64_t diag_sliders = pieces[WHITE][BISHOP] | pieces[BLACK][BISHOP] | pieces[WHITE][QUEEN] | pieces[BLACK][QUEEN];
    uint64_t orth_sliders = pieces[WHITE][ROOK] | pieces[BLACK][ROOK] | pieces[WHITE][QUEEN] | pieces[BLACK][QUEEN];

    int stm = side ^ 1;
    int res = 1;

    while (true) {
      attackers &= occ_m;
      uint64_t stm_att = attackers & occ[stm];
      if (!stm_att) break;

      res ^= 1;
      int pt = PAWN;
      uint64_t bb = 0;
      for (; pt <= KING; pt++) {
        bb = stm_att & pieces[stm][pt];
        if (bb) break;
      }

      if (pt == KING) {
        if (attackers & occ[stm ^ 1]) res ^= 1;
        break;
      }

      occ_m ^= sq_bb(lsb(bb));
      if (pt == PAWN || pt == BISHOP || pt == QUEEN) {
        attackers |= bishop_attacks(to, occ_m) & diag_sliders;
      }
      if (pt == ROOK || pt == QUEEN) {
        attackers |= rook_attacks(to, occ_m) & orth_sliders;
      }

      swap = SEE_V[pt] - swap;
      if (swap < res) break;
      stm ^= 1;
    }

    return bool(res);
  }
};

} // namespace h3
