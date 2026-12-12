#pragma once
#include <stdint.h>
#include "h3_board.hpp"

namespace h3 {

// 8 King Buckets (4 file-mirrored x 2/4 rank zones) x 768 features -> 160 SCReLU hidden
static constexpr int NNUE_KING_BUCKETS = 8;
static constexpr int NNUE_INPUTS = NNUE_KING_BUCKETS * 768; // 6144
static constexpr int NNUE_HIDDEN = 160;
static constexpr int NNUE_BUCKETS = 4;
static constexpr int HCE_FEATS = 16;

// 8 king buckets:
// 0: g1/h1/b1/a1 (rank 0, corner)
// 1: f1/c1 (rank 0, near-castled)
// 2: e1/d1 (rank 0, uncastled center)
// 3: rank 1 castled (f2/g2/h2 / c2/b2/a2)
// 4: rank 1 center (d2/e2)
// 5: rank 2..3 outer (files a-c / f-h)
// 6: rank 2..3 center (files d-e)
// 7: rank 4..7 active endgame king
inline int nnue_king_bucket(int ksq, int side) {
  int sq = (side == WHITE) ? ksq : (ksq ^ 56);
  int r = rank_of(sq);
  int f = file_of(sq);
  if (f < 4) f = 7 - f; // 4..7 (center=4,5=c/f,6=b/g,7=a/h)
  if (r == 0) {
    if (f >= 6) return 0;
    if (f == 5) return 1;
    return 2;
  }
  if (r == 1) {
    return (f >= 5) ? 3 : 4;
  }
  if (r <= 3) {
    return (f >= 5) ? 5 : 6;
  }
  return 7;
}

inline int nnue_hmirror(int ksq) {
  return (file_of(ksq) < 4) ? 7 : 0;
}

inline int nnue_feature_idx(int side, int ksq, int pc, int sq) {
  int kb = nnue_king_bucket(ksq, side);
  int hm = nnue_hmirror(ksq);
  int rel_pc = (side == WHITE) ? pc : ((pc >= 6) ? (pc - 6) : (pc + 6));
  int rel_sq = ((side == WHITE) ? sq : (sq ^ 56)) ^ hm;
  return kb * 768 + rel_pc * 64 + rel_sq;
}

inline int nnue_out_bucket(const Position& pos) {
  int n = popcount(pos.occ_all);
  int b = (n - 2) / 8;
  if (b < 0) b = 0;
  if (b >= NNUE_BUCKETS) b = NNUE_BUCKETS - 1;
  return b;
}

inline int game_phase_24(const Position& pos) {
  int p = popcount(pos.pieces[WHITE][KNIGHT] | pos.pieces[BLACK][KNIGHT] |
                   pos.pieces[WHITE][BISHOP] | pos.pieces[BLACK][BISHOP])
        + 2 * popcount(pos.pieces[WHITE][ROOK] | pos.pieces[BLACK][ROOK])
        + 4 * popcount(pos.pieces[WHITE][QUEEN] | pos.pieces[BLACK][QUEEN]);
  return p > 24 ? 24 : p;
}

// O(1) Zero-slider Bitboard HCE (pure bitmasks & popcounts: ~15 ns total!)
inline void extract_hce_features(const Position& pos, int16_t feats[HCE_FEATS]) {
  int stm = pos.side;
  int ntm = stm ^ 1;

  uint64_t wp = pos.pieces[WHITE][PAWN];
  uint64_t bp = pos.pieces[BLACK][PAWN];
  uint64_t wp_att = ((wp << 7) & ~FILE_H) | ((wp << 9) & ~FILE_A);
  uint64_t bp_att = ((bp >> 9) & ~FILE_H) | ((bp >> 7) & ~FILE_A);

  auto side_feats = [&](int c, uint64_t my_p, uint64_t en_p, uint64_t my_att, uint64_t en_att, int16_t out[HCE_FEATS]) {
    int en = c ^ 1;
    out[0] = int16_t(popcount(my_p));
    out[1] = int16_t(popcount(pos.pieces[c][KNIGHT]));
    out[2] = int16_t(popcount(pos.pieces[c][BISHOP]));
    out[3] = int16_t(popcount(pos.pieces[c][ROOK]));
    out[4] = int16_t(popcount(pos.pieces[c][QUEEN]));
    out[5] = int16_t(out[2] >= 2 ? 1 : 0);

    // Connected pawns & doubled pawns via bitshifts (O(1), no loops!)
    uint64_t phalanx = ((my_p << 1) & ~FILE_A) | ((my_p >> 1) & ~FILE_H);
    out[6] = int16_t(popcount((my_att | phalanx) & my_p));
    out[7] = int16_t(popcount(my_p & (my_p >> 8))); // adjacent doubled pawns
    out[8] = int16_t(popcount(my_att & (pos.occ[en] ^ en_p ^ sq_bb(pos.king_sq[en])))); // pawn threats

    // Central pawn space
    constexpr uint64_t CENTER_BOX = ((FILE_A << 2) | (FILE_A << 3) | (FILE_A << 4) | (FILE_A << 5)) &
                                    (RANK_3 | RANK_4 | RANK_5 | RANK_6);
    out[9] = int16_t(popcount(my_p & CENTER_BOX));

    // King pawn shield (r1/r2 around king)
    int ksq = pos.king_sq[c];
    int kf = file_of(ksq);
    int kr = (c == WHITE) ? rank_of(ksq) : (7 - rank_of(ksq));
    int shield = 0;
    if (kr <= 1) {
      uint64_t kspan = G_TAB.file_bb[kf] | G_TAB.adj_files[kf];
      uint64_t r1 = (c == WHITE) ? RANK_2 : RANK_7;
      uint64_t r2 = (c == WHITE) ? RANK_3 : RANK_6;
      shield = popcount(my_p & kspan & r1) * 2 + popcount(my_p & kspan & r2);
    }
    out[10] = int16_t(shield);

    // Passed pawns & rank progress + rook open files
    int pp_adv = 0, pp_high = 0, r_open = 0, r_7th = 0;
    uint64_t pc = my_p;
    while (pc) {
      int sq = pop_lsb(pc);
      if ((G_TAB.passed_mask[c][sq] & en_p) == 0) {
        int rr = (c == WHITE) ? rank_of(sq) : (7 - rank_of(sq));
        if (rr >= 5) pp_high += (rr - 4);
        else pp_adv += rr;
      }
    }
    uint64_t rc = pos.pieces[c][ROOK];
    while (rc) {
      int sq = pop_lsb(rc);
      uint64_t fm = G_TAB.file_bb[file_of(sq)];
      if ((my_p & fm) == 0) r_open += ((en_p & fm) == 0) ? 2 : 1;
      int rr = (c == WHITE) ? rank_of(sq) : (7 - rank_of(sq));
      if (rr == 6) r_7th++;
    }
    out[11] = int16_t(pp_adv);
    out[12] = int16_t(pp_high);
    out[13] = int16_t(r_open);
    out[14] = int16_t(r_7th);
  };

  int16_t sf[HCE_FEATS] = {0}, nf[HCE_FEATS] = {0};
  side_feats(stm, pos.pieces[stm][PAWN], pos.pieces[ntm][PAWN], (stm == WHITE ? wp_att : bp_att), (ntm == WHITE ? wp_att : bp_att), sf);
  side_feats(ntm, pos.pieces[ntm][PAWN], pos.pieces[stm][PAWN], (ntm == WHITE ? wp_att : bp_att), (stm == WHITE ? wp_att : bp_att), nf);
  for (int i = 0; i < HCE_FEATS - 1; i++) feats[i] = int16_t(sf[i] - nf[i]);
  feats[15] = 1; // STM tempo
}

} // namespace h3
