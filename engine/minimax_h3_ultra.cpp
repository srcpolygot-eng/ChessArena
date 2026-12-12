#include <stdint.h>
#include <stddef.h>
#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif
#include "h3_board.hpp"
#include "h3_hce.hpp"
#include "h3_nnue_weights.hpp"

extern "C" {
  void* memset(void* dst, int c, size_t n) {
    uint8_t* p = static_cast<uint8_t*>(dst);
    uint8_t v = uint8_t(c);
    for (size_t i = 0; i < n; i++) p[i] = v;
    return dst;
  }
  void* memcpy(void* dst, const void* src, size_t n) {
    uint8_t* d = static_cast<uint8_t*>(dst);
    const uint8_t* s = static_cast<const uint8_t*>(src);
    for (size_t i = 0; i < n; i++) d[i] = s[i];
    return dst;
  }
  void* memmove(void* dst, const void* src, size_t n) {
    uint8_t* d = static_cast<uint8_t*>(dst);
    const uint8_t* s = static_cast<const uint8_t*>(src);
    if (d < s) {
      for (size_t i = 0; i < n; i++) d[i] = s[i];
    } else if (d > s) {
      for (size_t i = n; i > 0; i--) d[i - 1] = s[i - 1];
    }
    return dst;
  }

#ifdef __wasm__
  __attribute__((import_module("env"), import_name("now_ms")))
#endif
  double now_ms(void);
}

#ifndef WASM_EXPORT
#ifdef __wasm__
#define WASM_EXPORT __attribute__((visibility("default")))
#else
#define WASM_EXPORT
#endif
#endif

namespace h3 {

static constexpr int INF_SCORE = 32000;
static constexpr int MATE_SCORE = 30000;
static constexpr int MATE_IN_MAX = 29000;

static inline int16_t score_to_tt(int s, int ply) {
  if (s >= MATE_IN_MAX) return int16_t(s + ply);
  if (s <= -MATE_IN_MAX) return int16_t(s - ply);
  return int16_t(s);
}

static inline int score_from_tt(int s, int ply) {
  if (s >= MATE_IN_MAX) return s - ply;
  if (s <= -MATE_IN_MAX) return s + ply;
  return s;
}

static inline int clamp_i(int v, int lo, int hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}
static inline int abs_i(int v) { return v < 0 ? -v : v; }
static inline int min_i(int a, int b) { return a < b ? a : b; }
static inline int max_i(int a, int b) { return a > b ? a : b; }

// Lazy King-Bucketed NNUE Accumulator
struct alignas(16) Accumulator {
  int16_t acc[2][NNUE_HIDDEN];
  int32_t psqt[2][NNUE_BUCKETS];
  int8_t kbucket[2];
  int8_t hmirror[2];
  bool ready[2];
};

static inline void vec_add_i16(int16_t* dst, const int16_t* src) {
#ifdef __wasm_simd128__
  for (int j = 0; j < NNUE_HIDDEN; j += 8) {
    v128_t a = wasm_v128_load(dst + j);
    v128_t b = wasm_v128_load(src + j);
    wasm_v128_store(dst + j, wasm_i16x8_add(a, b));
  }
#else
  for (int j = 0; j < NNUE_HIDDEN; j++) dst[j] += src[j];
#endif
}

static inline void vec_sub1_add1_i16(int16_t* dst, const int16_t* sub1, const int16_t* add1) {
#ifdef __wasm_simd128__
  for (int j = 0; j < NNUE_HIDDEN; j += 8) {
    v128_t a = wasm_v128_load(dst + j);
    v128_t s1 = wasm_v128_load(sub1 + j);
    v128_t p1 = wasm_v128_load(add1 + j);
    wasm_v128_store(dst + j, wasm_i16x8_add(wasm_i16x8_sub(a, s1), p1));
  }
#else
  for (int j = 0; j < NNUE_HIDDEN; j++) dst[j] += add1[j] - sub1[j];
#endif
}

static inline void vec_sub2_add1_i16(int16_t* dst, const int16_t* sub1, const int16_t* sub2, const int16_t* add1) {
#ifdef __wasm_simd128__
  for (int j = 0; j < NNUE_HIDDEN; j += 8) {
    v128_t a = wasm_v128_load(dst + j);
    v128_t s = wasm_i16x8_add(wasm_v128_load(sub1 + j), wasm_v128_load(sub2 + j));
    v128_t p1 = wasm_v128_load(add1 + j);
    wasm_v128_store(dst + j, wasm_i16x8_add(wasm_i16x8_sub(a, s), p1));
  }
#else
  for (int j = 0; j < NNUE_HIDDEN; j++) dst[j] += add1[j] - sub1[j] - sub2[j];
#endif
}

static inline void vec_sub2_add2_i16(int16_t* dst, const int16_t* sub1, const int16_t* sub2, const int16_t* add1, const int16_t* add2) {
#ifdef __wasm_simd128__
  for (int j = 0; j < NNUE_HIDDEN; j += 8) {
    v128_t a = wasm_v128_load(dst + j);
    v128_t s = wasm_i16x8_add(wasm_v128_load(sub1 + j), wasm_v128_load(sub2 + j));
    v128_t p = wasm_i16x8_add(wasm_v128_load(add1 + j), wasm_v128_load(add2 + j));
    wasm_v128_store(dst + j, wasm_i16x8_add(wasm_i16x8_sub(a, s), p));
  }
#else
  for (int j = 0; j < NNUE_HIDDEN; j++) dst[j] += add1[j] + add2[j] - sub1[j] - sub2[j];
#endif
}

static void refresh_side_accumulator(const Position& pos, int c, Accumulator& a) {
  int ksq = pos.king_sq[c];
  a.kbucket[c] = int8_t(nnue_king_bucket(ksq, c));
  a.hmirror[c] = int8_t(nnue_hmirror(ksq));
  a.ready[c] = true;

  memcpy(a.acc[c], NNUE_FT_B, sizeof(int16_t) * NNUE_HIDDEN);
  for (int b = 0; b < NNUE_BUCKETS; b++) a.psqt[c][b] = 0;

  uint64_t occ = pos.occ_all;
  while (occ) {
    int sq = pop_lsb(occ);
    int pc = pos.board[sq];
    int f = nnue_feature_idx(c, ksq, pc, sq);
    vec_add_i16(a.acc[c], &NNUE_FT_W[f * NNUE_HIDDEN]);
    const int16_t* ps = &NNUE_PSQT_W[f * NNUE_BUCKETS];
    for (int b = 0; b < NNUE_BUCKETS; b++) a.psqt[c][b] += ps[b];
  }
}

static inline void refresh_accumulator(const Position& pos, Accumulator& a) {
  refresh_side_accumulator(pos, WHITE, a);
  refresh_side_accumulator(pos, BLACK, a);
}

static inline int rel_feat_idx(int c, int8_t kb, int8_t hm, int pc, int sq) {
  int rpc = (c == WHITE) ? pc : ((pc >= 6) ? (pc - 6) : (pc + 6));
  int rsq = ((c == WHITE) ? sq : (sq ^ 56)) ^ hm;
  return kb * 768 + rpc * 64 + rsq;
}

static inline void apply_side_delta_fused(int c, int8_t kb, int8_t hm, int us, Move m, int r_from_castle, Accumulator& a) {
  int them = us ^ 1;
  int from = move_from(m);
  int to = move_to(m);
  uint32_t flags = move_flags(m);
  int pc = move_piece(m);
  int cap = move_cap(m);

  if (flags == FLAG_CASTLE) {
    int r_to = (to > from) ? make_sq(rank_of(from), 5) : make_sq(rank_of(from), 3);
    int rk_pc = us * 6 + ROOK;
    int f_sub1 = rel_feat_idx(c, kb, hm, pc, from);
    int f_sub2 = rel_feat_idx(c, kb, hm, rk_pc, r_from_castle);
    int f_add1 = rel_feat_idx(c, kb, hm, pc, to);
    int f_add2 = rel_feat_idx(c, kb, hm, rk_pc, r_to);
    vec_sub2_add2_i16(a.acc[c], &NNUE_FT_W[f_sub1 * NNUE_HIDDEN], &NNUE_FT_W[f_sub2 * NNUE_HIDDEN],
                      &NNUE_FT_W[f_add1 * NNUE_HIDDEN], &NNUE_FT_W[f_add2 * NNUE_HIDDEN]);
    for (int b = 0; b < NNUE_BUCKETS; b++) {
      a.psqt[c][b] += NNUE_PSQT_W[f_add1 * NNUE_BUCKETS + b] + NNUE_PSQT_W[f_add2 * NNUE_BUCKETS + b]
                    - NNUE_PSQT_W[f_sub1 * NNUE_BUCKETS + b] - NNUE_PSQT_W[f_sub2 * NNUE_BUCKETS + b];
    }
    return;
  }

  int placed = is_promo(m) ? (us * 6 + promo_pt(m)) : pc;
  int f_sub1 = rel_feat_idx(c, kb, hm, pc, from);
  int f_add1 = rel_feat_idx(c, kb, hm, placed, to);

  if (flags == FLAG_EP || cap != NO_PIECE) {
    int cap_pc = (flags == FLAG_EP) ? (them * 6 + PAWN) : cap;
    int cap_sq = (flags == FLAG_EP) ? ((us == WHITE) ? (to - 8) : (to + 8)) : to;
    int f_sub2 = rel_feat_idx(c, kb, hm, cap_pc, cap_sq);
    vec_sub2_add1_i16(a.acc[c], &NNUE_FT_W[f_sub1 * NNUE_HIDDEN], &NNUE_FT_W[f_sub2 * NNUE_HIDDEN],
                      &NNUE_FT_W[f_add1 * NNUE_HIDDEN]);
    for (int b = 0; b < NNUE_BUCKETS; b++) {
      a.psqt[c][b] += NNUE_PSQT_W[f_add1 * NNUE_BUCKETS + b]
                    - NNUE_PSQT_W[f_sub1 * NNUE_BUCKETS + b] - NNUE_PSQT_W[f_sub2 * NNUE_BUCKETS + b];
    }
  } else {
    vec_sub1_add1_i16(a.acc[c], &NNUE_FT_W[f_sub1 * NNUE_HIDDEN], &NNUE_FT_W[f_add1 * NNUE_HIDDEN]);
    for (int b = 0; b < NNUE_BUCKETS; b++) {
      a.psqt[c][b] += NNUE_PSQT_W[f_add1 * NNUE_BUCKETS + b] - NNUE_PSQT_W[f_sub1 * NNUE_BUCKETS + b];
    }
  }
}

// Forward declarations for SearchState lazy accumulator resolution
enum Bound : uint8_t { BOUND_NONE = 0, BOUND_EXACT = 1, BOUND_LOWER = 2, BOUND_UPPER = 3 };

struct TTEntry {
  uint32_t key32;
  Move move;
  int16_t score;
  int16_t eval;
  int8_t depth;
  uint8_t flags;
  uint16_t pad;
};
static_assert(sizeof(TTEntry) == 16, "TTEntry must be 16 bytes");

static constexpr size_t TT_SIZE = 1u << 20;
static constexpr size_t TT_MASK = TT_SIZE - 1;

struct SearchState {
  TTEntry tt[TT_SIZE];
  uint8_t tt_gen = 0;

  Accumulator acc_stack[MAX_PLY + 6];
  Move acc_dirty_move[MAX_PLY + 6];
  int8_t acc_dirty_us[MAX_PLY + 6];
  uint8_t acc_king_sq[MAX_PLY + 6][2];
  uint8_t acc_castle_rfrom[MAX_PLY + 6];

  Move pv_table[MAX_PLY + 6][MAX_PLY + 6];
  int pv_len[MAX_PLY + 6];

  Move killers[MAX_PLY + 6][2];
  Move countermove[12][64];
  int16_t main_hist[2][64][64];
  int16_t cap_hist[12][64][7];
  int16_t cont_hist[12][64][12][64];

  Move path_moves[MAX_PLY + 6];
  int path_pieces[MAX_PLY + 6];
  int eval_stack[MAX_PLY + 6];

  uint64_t rep_stack[1024];
  int rep_prior_end = 0;
  int rep_top = 0;

  int lmr_table[64][64];
  bool lmr_ready = false;

  double start_ms = 0.0;
  double soft_ms = 0.0;
  double hard_ms = 0.0;
  uint64_t nodes = 0;
  int seldepth = 0;
  int contempt = 0;
  bool stop_flag = false;

  char io_buf[32768];
};

static SearchState G_S;

static inline void ensure_acc_ready(const Position& pos, int ply) {
  Accumulator& cur = G_S.acc_stack[ply];
  for (int c = 0; c < 2; c++) {
    if (cur.ready[c]) continue;
    int p = ply;
    while (p > 0 && !G_S.acc_stack[p].ready[c] && G_S.acc_dirty_move[p] != MOVE_NONE) {
      p--;
    }
    if (!G_S.acc_stack[p].ready[c] || (ply - p) > 4) {
      refresh_side_accumulator(pos, c, cur);
      continue;
    }
    int8_t kb = G_S.acc_stack[p].kbucket[c];
    int8_t hm = G_S.acc_stack[p].hmirror[c];
    bool bucket_changed = false;
    for (int k = p + 1; k <= ply; k++) {
      if (G_S.acc_dirty_move[k] == 0xFFFFFFFFu) continue;
      int ksq = G_S.acc_king_sq[k][c];
      if (int8_t(nnue_king_bucket(ksq, c)) != kb || int8_t(nnue_hmirror(ksq)) != hm) {
        bucket_changed = true;
        break;
      }
    }
    if (bucket_changed) {
      refresh_side_accumulator(pos, c, cur);
      continue;
    }
    memcpy(cur.acc[c], G_S.acc_stack[p].acc[c], sizeof(int16_t) * NNUE_HIDDEN);
    for (int b = 0; b < NNUE_BUCKETS; b++) cur.psqt[c][b] = G_S.acc_stack[p].psqt[c][b];
    cur.kbucket[c] = kb;
    cur.hmirror[c] = hm;
    cur.ready[c] = true;
    for (int k = p + 1; k <= ply; k++) {
      Move dm = G_S.acc_dirty_move[k];
      if (dm == 0xFFFFFFFFu) continue;
      apply_side_delta_fused(c, kb, hm, G_S.acc_dirty_us[k], dm, G_S.acc_castle_rfrom[k], cur);
    }
  }
}

static inline int screlu_dot_block(const int16_t* acc, const int16_t* ow) {
  // Returns accumulated sum in i64
  return 0;
}

static inline int evaluate(const Position& pos, int ply) {
  ensure_acc_ready(pos, ply);
  const Accumulator& a = G_S.acc_stack[ply];
  int stm = pos.side;
  int ntm = stm ^ 1;
  int b = nnue_out_bucket(pos);

  int64_t sum = int64_t(NNUE_OUT_B[b]) * (NNUE_QA * NNUE_QA);
  const int16_t* ow = &NNUE_OUT_W[b * 2 * NNUE_HIDDEN];
  const int16_t* acc0 = a.acc[stm];
  const int16_t* acc1 = a.acc[ntm];

#ifdef __wasm_simd128__
  const v128_t v_zero = wasm_i16x8_splat(0);
  const v128_t v_qa = wasm_i16x8_splat(NNUE_QA);
  v128_t v_sum0 = wasm_i64x2_splat(0);
  v128_t v_sum1 = wasm_i64x2_splat(0);

  auto accum_vec = [&](const int16_t* ap, const int16_t* wp) {
    for (int j = 0; j < NNUE_HIDDEN; j += 8) {
      v128_t x = wasm_i16x8_min(wasm_i16x8_max(wasm_v128_load(ap + j), v_zero), v_qa);
      v128_t w = wasm_v128_load(wp + j);
      // (x * w) fits in i32 via extmul, then multiply by x in i64 via extmul_i32x4 -> i64x2!
      v128_t xw_lo = wasm_i32x4_extmul_low_i16x8(x, w);
      v128_t xw_hi = wasm_i32x4_extmul_high_i16x8(x, w);
      v128_t x_lo = wasm_i32x4_extend_low_i16x8(x);
      v128_t x_hi = wasm_i32x4_extend_high_i16x8(x);
      v_sum0 = wasm_i64x2_add(v_sum0, wasm_i64x2_extmul_low_i32x4(xw_lo, x_lo));
      v_sum1 = wasm_i64x2_add(v_sum1, wasm_i64x2_extmul_high_i32x4(xw_lo, x_lo));
      v_sum0 = wasm_i64x2_add(v_sum0, wasm_i64x2_extmul_low_i32x4(xw_hi, x_hi));
      v_sum1 = wasm_i64x2_add(v_sum1, wasm_i64x2_extmul_high_i32x4(xw_hi, x_hi));
    }
  };
  accum_vec(acc0, ow);
  accum_vec(acc1, ow + NNUE_HIDDEN);
  v128_t vt = wasm_i64x2_add(v_sum0, v_sum1);
  sum += wasm_i64x2_extract_lane(vt, 0) + wasm_i64x2_extract_lane(vt, 1);
#else
  for (int j = 0; j < NNUE_HIDDEN; j++) {
    int32_t c0 = acc0[j];
    if (c0 < 0) c0 = 0; else if (c0 > NNUE_QA) c0 = NNUE_QA;
    int32_t c1 = acc1[j];
    if (c1 < 0) c1 = 0; else if (c1 > NNUE_QA) c1 = NNUE_QA;
    sum += int64_t(c0 * ow[j]) * int64_t(c0) + int64_t(c1 * ow[NNUE_HIDDEN + j]) * int64_t(c1);
  }
#endif

  int32_t nnue_cp = int32_t((sum * int64_t(NNUE_SCALE)) / (int64_t(NNUE_QA) * NNUE_QA * NNUE_QB));
  int32_t psqt_cp = (a.psqt[stm][b] - a.psqt[ntm][b]) / 2;

  // Jointly-trained Bitboard GM HCE
  int16_t hfeats[HCE_FEATS];
  extract_hce_features(pos, hfeats);
  int32_t mg = 0, eg = 0;
  for (int k = 0; k < HCE_FEATS; k++) {
    int32_t fv = hfeats[k];
    mg += fv * HCE_MG_W[k];
    eg += fv * HCE_EG_W[k];
  }
  int ph = game_phase_24(pos);
  int32_t hce_cp = (mg * ph + eg * (24 - ph)) / 24;

  int eval = nnue_cp + psqt_cp + hce_cp;

  // Endgame mop-up & opposite-color bishop draw scaling
  int total_non_pawns = popcount(pos.occ_all ^ (pos.pieces[WHITE][PAWN] | pos.pieces[BLACK][PAWN] | pos.pieces[WHITE][KING] | pos.pieces[BLACK][KING]));
  if (total_non_pawns <= 2) {
    if (total_non_pawns == 2 && popcount(pos.pieces[WHITE][BISHOP]) == 1 && popcount(pos.pieces[BLACK][BISHOP]) == 1) {
      bool wl = (pos.pieces[WHITE][BISHOP] & LIGHT_SQUARES) != 0;
      bool bl = (pos.pieces[BLACK][BISHOP] & LIGHT_SQUARES) != 0;
      if (wl != bl) {
        eval = (eval * 3) / 5;
      }
    }
    auto mop_up = [&](int win_c, int lose_c) -> int {
      if ((pos.pieces[lose_c][KNIGHT] | pos.pieces[lose_c][BISHOP] | pos.pieces[lose_c][ROOK] | pos.pieces[lose_c][QUEEN]) != 0) return 0;
      if (pos.pieces[lose_c][PAWN] != 0) return 0;
      if ((pos.pieces[win_c][ROOK] | pos.pieces[win_c][QUEEN] | pos.pieces[win_c][BISHOP]) == 0 &&
          popcount(pos.pieces[win_c][KNIGHT]) < 2 && pos.pieces[win_c][PAWN] == 0) return 0;
      int lks = pos.king_sq[lose_c];
      int wks = pos.king_sq[win_c];
      int lr = rank_of(lks), lf = file_of(lks);
      int wr = rank_of(wks), wf = file_of(wks);
      int dr_c = abs_i(lr * 2 - 7), df_c = abs_i(lf * 2 - 7);
      int cmd = (dr_c + df_c) * 5;
      int dist = abs_i(lr - wr) + abs_i(lf - wf);
      return cmd + (14 - dist) * 5;
    };
    eval += mop_up(stm, ntm) - mop_up(ntm, stm);
  }

  // 50-move dampening
  if (pos.halfmove > 20) {
    int factor = max_i(16, 120 - int(pos.halfmove));
    eval = (eval * factor) / 100;
  }

  return clamp_i(eval, -MATE_IN_MAX + 1, MATE_IN_MAX - 1);
}

static void init_lmr() {
  if (G_S.lmr_ready) return;
  auto ln_approx = [](int x) -> double {
    double v = double(x);
    double y = (v - 1.0) / (v + 1.0);
    double y2 = y * y;
    double res = 0.0;
    double term = y;
    for (int k = 1; k <= 19; k += 2) {
      res += term / double(k);
      term *= y2;
    }
    return 2.0 * res;
  };
  for (int d = 0; d < 64; d++) {
    for (int m = 0; m < 64; m++) {
      if (d == 0 || m == 0) G_S.lmr_table[d][m] = 0;
      else {
        double r = 0.75 + ln_approx(d) * ln_approx(m) / 2.25;
        G_S.lmr_table[d][m] = int(r + 0.5);
      }
    }
  }
  G_S.lmr_ready = true;
}

static inline void check_time() {
  if ((G_S.nodes & 2047ULL) == 0 && !G_S.stop_flag) {
    if (now_ms() - G_S.start_ms >= G_S.hard_ms) {
      G_S.stop_flag = true;
    }
  }
}

static inline void update_hist(int16_t& entry, int bonus) {
  int clamped = clamp_i(bonus, -16384, 16384);
  int v = int(entry) + clamped - (int(entry) * abs_i(clamped)) / 16384;
  entry = int16_t(clamp_i(v, -16384, 16384));
}

static inline int draw_score(int ply) {
  int jitter = (G_S.nodes & 2) ? 1 : -1;
  int base = (ply & 1) ? G_S.contempt : -G_S.contempt;
  return base + jitter;
}

static inline bool is_repetition(uint64_t hash, int halfmove) {
  int limit = max_i(0, G_S.rep_top - halfmove);
  int hits = 0;
  for (int i = G_S.rep_top - 2; i >= limit; i -= 2) {
    if (G_S.rep_stack[i] == hash) {
      if (i >= G_S.rep_prior_end) return true;
      hits++;
      if (hits >= 2) return true;
    }
  }
  return false;
}

static inline bool tt_probe(uint64_t key, TTEntry& out) {
  const TTEntry& e = G_S.tt[key & TT_MASK];
  uint32_t k32 = uint32_t(key >> 20);
  if (e.key32 == k32 && (e.flags & 3u) != BOUND_NONE) {
    out = e;
    return true;
  }
  out.key32 = 0;
  out.move = MOVE_NONE;
  out.flags = 0;
  return false;
}

static inline void tt_store(uint64_t key, Move m, int score, int eval, int depth, Bound b, int ply) {
  TTEntry& e = G_S.tt[key & TT_MASK];
  uint32_t k32 = uint32_t(key >> 20);
  uint8_t age = (e.flags >> 2);
  uint8_t ebnd = (e.flags & 3u);
  bool empty = (ebnd == BOUND_NONE);
  bool same = (!empty && e.key32 == k32);
  bool replace = empty || (same && (b == BOUND_EXACT || depth >= e.depth - 2)) ||
                 (age != G_S.tt_gen) || (depth >= e.depth);
  if (!replace) {
    if (same && e.move == MOVE_NONE && m != MOVE_NONE) e.move = m;
    return;
  }
  if (m != MOVE_NONE || !same) e.move = m;
  e.key32 = k32;
  e.score = score_to_tt(score, ply);
  e.eval = int16_t(eval);
  e.depth = int8_t(depth);
  e.flags = uint8_t((uint8_t(b) & 3u) | (G_S.tt_gen << 2));
}

static constexpr int MVV_LVA_VAL[7] = { 100, 320, 330, 500, 950, 20000, 0 };

static void score_moves(const Position& pos, const Move* moves, int* scores, int count,
                        Move tt_move, int ply, bool qsearch_mode) {
  int us = pos.side;
  Move prev_m = (ply > 0) ? G_S.path_moves[ply - 1] : MOVE_NONE;
  int prev_pc = (ply > 0) ? G_S.path_pieces[ply - 1] : 0;
  int prev_to = (prev_m != MOVE_NONE) ? move_to(prev_m) : 0;
  Move cm = (prev_m != MOVE_NONE) ? G_S.countermove[prev_pc][prev_to] : MOVE_NONE;

  Move prev2_m = (ply > 1) ? G_S.path_moves[ply - 2] : MOVE_NONE;
  int prev2_pc = (ply > 1) ? G_S.path_pieces[ply - 2] : 0;
  int prev2_to = (prev2_m != MOVE_NONE) ? move_to(prev2_m) : 0;

  for (int i = 0; i < count; i++) {
    Move m = moves[i];
    if (m == tt_move) {
      scores[i] = 30000000;
      continue;
    }
    int pc = move_piece(m);
    int from = move_from(m);
    int to = move_to(m);
    int cap = move_cap(m);

    if (cap != NO_PIECE || is_promo(m)) {
      int cap_pt = (cap == NO_PIECE) ? NO_PT : (cap % 6);
      int base = (cap != NO_PIECE) ? (MVV_LVA_VAL[cap_pt] * 16 - (pc % 6) * 2) : 0;
      if (is_promo(m)) {
        int pp = promo_pt(m);
        base += (pp == QUEEN) ? 14000 : (pp == KNIGHT ? 8000 : 2000);
      }
      base += G_S.cap_hist[pc][to][cap_pt];
      if (!qsearch_mode && cap != NO_PIECE && !pos.see_ge(m, 0)) {
        scores[i] = -100000 + base;
      } else {
        scores[i] = 10000000 + base;
      }
    } else {
      if (m == G_S.killers[ply][0]) {
        scores[i] = 9000000;
      } else if (m == G_S.killers[ply][1]) {
        scores[i] = 8500000;
      } else if (m == cm) {
        scores[i] = 8000000;
      } else {
        int h = G_S.main_hist[us][from][to];
        if (prev_m != MOVE_NONE) h += G_S.cont_hist[prev_pc][prev_to][pc][to];
        if (prev2_m != MOVE_NONE) h += (G_S.cont_hist[prev2_pc][prev2_to][pc][to] >> 1);
        scores[i] = h;
      }
    }
  }
}

static inline Move pick_next_move(Move* moves, int* scores, int count, int idx) {
  int best_i = idx;
  int best_s = scores[idx];
  for (int j = idx + 1; j < count; j++) {
    if (scores[j] > best_s) {
      best_s = scores[j];
      best_i = j;
    }
  }
  if (best_i != idx) {
    Move tm = moves[idx]; moves[idx] = moves[best_i]; moves[best_i] = tm;
    int ts = scores[idx]; scores[idx] = scores[best_i]; scores[best_i] = ts;
  }
  return moves[idx];
}

static inline void mark_child_acc_dirty(const Position& pos, int ply, int us, Move m) {
  G_S.acc_stack[ply + 1].ready[WHITE] = false;
  G_S.acc_stack[ply + 1].ready[BLACK] = false;
  G_S.acc_dirty_move[ply + 1] = m;
  G_S.acc_dirty_us[ply + 1] = int8_t(us);
  G_S.acc_king_sq[ply + 1][WHITE] = uint8_t(pos.king_sq[WHITE]);
  G_S.acc_king_sq[ply + 1][BLACK] = uint8_t(pos.king_sq[BLACK]);
  G_S.acc_castle_rfrom[ply + 1] = (move_flags(m) == FLAG_CASTLE)
    ? uint8_t((move_to(m) > move_from(m)) ? pos.castle_rook_sq[us * 2] : pos.castle_rook_sq[us * 2 + 1])
    : 0;
}

static int qsearch(Position& pos, int alpha, int beta, int ply) {
  check_time();
  if (G_S.stop_flag) return 0;

  if (ply > G_S.seldepth) G_S.seldepth = ply;
  if (ply >= MAX_PLY - 4) return evaluate(pos, ply);
  if (pos.is_insufficient_material() || pos.halfmove >= 100) return draw_score(ply);

  G_S.nodes++;

  TTEntry tte;
  Move tt_move = MOVE_NONE;
  bool q_tt_hit = tt_probe(pos.hash, tte);
  if (q_tt_hit) {
    tt_move = tte.move;
    int tts = score_from_tt(tte.score, ply);
    uint8_t bnd = tte.flags & 3u;
    if (bnd == BOUND_EXACT || (bnd == BOUND_LOWER && tts >= beta) || (bnd == BOUND_UPPER && tts <= alpha)) {
      return tts;
    }
  }

  bool in_chk = pos.in_check(pos.side);
  int stand_pat = -INF_SCORE;
  if (!in_chk) {
    stand_pat = (q_tt_hit && abs_i(tte.eval) < MATE_IN_MAX) ? int(tte.eval) : evaluate(pos, ply);
    if (stand_pat >= beta) return stand_pat;
    if (stand_pat > alpha) alpha = stand_pat;
  }

  Move moves[MAX_MOVES];
  int scores[MAX_MOVES];
  int count = pos.generate_moves(moves, !in_chk);
  score_moves(pos, moves, scores, count, tt_move, ply, true);

  int orig_alpha = alpha;
  int best_score = in_chk ? (-MATE_SCORE + ply) : stand_pat;
  Move best_move = MOVE_NONE;
  int legal = 0;
  int us = pos.side;
  Undo u;

  for (int i = 0; i < count; i++) {
    Move m = pick_next_move(moves, scores, count, i);

    if (!in_chk && m != tt_move) {
      int cap = move_cap(m);
      int delta = 180 + (cap != NO_PIECE ? MVV_LVA_VAL[cap % 6] : 0) + (is_promo(m) ? 900 : 0);
      if (stand_pat + delta <= alpha) continue;
      if (cap != NO_PIECE && !is_promo(m) && !pos.see_ge(m, 0)) continue;
    }

    pos.make_move(m, u);
    if (pos.in_check(us)) {
      pos.unmake_move(m, u);
      continue;
    }
    legal++;
    mark_child_acc_dirty(pos, ply, us, m);
    G_S.path_moves[ply] = m;
    G_S.path_pieces[ply] = move_piece(m);

    int score = -qsearch(pos, -beta, -alpha, ply + 1);
    pos.unmake_move(m, u);

    if (G_S.stop_flag) return 0;
    if (score > best_score) {
      best_score = score;
      best_move = m;
      if (score > alpha) {
        alpha = score;
        if (score >= beta) {
          tt_store(pos.hash, m, score, in_chk ? 0 : stand_pat, 0, BOUND_LOWER, ply);
          return score;
        }
      }
    }
  }

  if (in_chk && legal == 0) {
    return -MATE_SCORE + ply;
  }
  Bound b = (best_score > orig_alpha) ? BOUND_EXACT : BOUND_UPPER;
  tt_store(pos.hash, best_move, best_score, in_chk ? 0 : stand_pat, 0, b, ply);
  return best_score;
}

static int alpha_beta(Position& pos, int depth, int alpha, int beta, int ply,
                      bool cut_node, Move excluded_move = MOVE_NONE) {
  if (ply >= MAX_PLY - 4) return evaluate(pos, ply);
  G_S.pv_len[ply] = ply;

  if (depth <= 0) {
    return qsearch(pos, alpha, beta, ply);
  }

  check_time();
  if (G_S.stop_flag) return 0;

  if (ply > G_S.seldepth) G_S.seldepth = ply;
  bool root = (ply == 0);
  bool pv_node = (beta - alpha) > 1;

  if (!root) {
    if (pos.halfmove >= 100 || pos.is_insufficient_material()) {
      return draw_score(ply);
    }
    if (is_repetition(pos.hash, pos.halfmove)) {
      return draw_score(ply);
    }
    int r_alpha = max_i(alpha, -MATE_SCORE + ply);
    int r_beta = min_i(beta, MATE_SCORE - ply - 1);
    if (r_alpha >= r_beta) return r_alpha;
    alpha = r_alpha;
    beta = r_beta;
  }

  G_S.nodes++;

  bool in_chk = pos.in_check(pos.side);

  // TT Probe
  TTEntry tte;
  Move tt_move = MOVE_NONE;
  int tt_score = 0;
  int tt_depth = -1;
  uint8_t tt_bound = BOUND_NONE;
  bool tt_hit = (excluded_move == MOVE_NONE) && tt_probe(pos.hash, tte);
  if (tt_hit) {
    tt_move = tte.move;
    tt_score = score_from_tt(tte.score, ply);
    tt_depth = tte.depth;
    tt_bound = tte.flags & 3u;
    if (!pv_node && tt_depth >= depth) {
      if (tt_bound == BOUND_EXACT ||
          (tt_bound == BOUND_LOWER && tt_score >= beta) ||
          (tt_bound == BOUND_UPPER && tt_score <= alpha)) {
        return tt_score;
      }
    }
  }

  // Static Eval & Improving
  int static_eval = 0;
  bool improving = false;
  if (in_chk) {
    static_eval = -MATE_SCORE + ply;
    G_S.eval_stack[ply] = -INF_SCORE;
  } else if (excluded_move != MOVE_NONE) {
    static_eval = G_S.eval_stack[ply];
  } else {
    if (tt_hit && abs_i(tte.eval) < MATE_IN_MAX) {
      static_eval = int(tte.eval);
    } else {
      static_eval = evaluate(pos, ply);
    }
    G_S.eval_stack[ply] = static_eval;
    if (ply >= 2 && G_S.eval_stack[ply - 2] != -INF_SCORE) {
      improving = (static_eval > G_S.eval_stack[ply - 2]);
    } else if (ply >= 4 && G_S.eval_stack[ply - 4] != -INF_SCORE) {
      improving = (static_eval > G_S.eval_stack[ply - 4]);
    }
  }

  // Whole-node pruning
  if (!root && !pv_node && !in_chk && excluded_move == MOVE_NONE) {
    // Razoring
    if (depth <= 2 && static_eval + 240 * depth < alpha) {
      int qv = qsearch(pos, alpha, beta, ply);
      if (G_S.stop_flag) return 0;
      if (qv <= alpha) return qv;
    }

    // Reverse Futility Pruning
    if (depth <= 7 && abs_i(beta) < MATE_IN_MAX) {
      int margin = 75 * (depth - (improving ? 1 : 0));
      if (static_eval - margin >= beta) {
        return static_eval - margin;
      }
    }

    // Null-Move Pruning with Verification
    if (depth >= 3 && static_eval >= beta && pos.has_non_pawn_material(pos.side) &&
        (ply == 0 || G_S.path_moves[ply - 1] != MOVE_NONE)) {
      int R = 3 + depth / 4 + min_i((static_eval - beta) / 200, 3);
      Undo nu;
      pos.make_null_move(nu);
      if (G_S.acc_stack[ply].ready[WHITE] && G_S.acc_stack[ply].ready[BLACK]) {
        G_S.acc_stack[ply + 1] = G_S.acc_stack[ply];
        G_S.acc_dirty_move[ply + 1] = MOVE_NONE;
      } else {
        G_S.acc_stack[ply + 1].ready[WHITE] = false;
        G_S.acc_stack[ply + 1].ready[BLACK] = false;
        G_S.acc_dirty_move[ply + 1] = 0xFFFFFFFFu;
        G_S.acc_king_sq[ply + 1][WHITE] = uint8_t(pos.king_sq[WHITE]);
        G_S.acc_king_sq[ply + 1][BLACK] = uint8_t(pos.king_sq[BLACK]);
      }
      G_S.path_moves[ply] = MOVE_NONE;
      G_S.path_pieces[ply] = 0;
      bool pushed_rep = false;
      if (G_S.rep_top < 1020) { G_S.rep_stack[G_S.rep_top++] = pos.hash; pushed_rep = true; }
      int nscore = -alpha_beta(pos, depth - R, -beta, -beta + 1, ply + 1, !cut_node);
      if (pushed_rep) G_S.rep_top--;
      pos.unmake_null_move(nu);
      if (G_S.stop_flag) return 0;

      if (nscore >= beta) {
        if (nscore >= MATE_IN_MAX) nscore = beta;
        if (depth < 10) return nscore;
        int vscore = alpha_beta(pos, depth - R, beta - 1, beta, ply, false);
        if (G_S.stop_flag) return 0;
        if (vscore >= beta) return nscore;
      }
    }

    // ProbCut
    if (depth >= 5 && abs_i(beta) < MATE_IN_MAX) {
      int prob_beta = beta + 185 - (improving ? 45 : 0);
      if (!tt_hit || tt_depth < depth - 3 || tt_score >= prob_beta) {
        Move pc_moves[MAX_MOVES];
        int pc_scores[MAX_MOVES];
        int pc_n = pos.generate_moves(pc_moves, true);
        score_moves(pos, pc_moves, pc_scores, pc_n, tt_move, ply, true);
        int us = pos.side;
        Undo u;
        for (int i = 0; i < pc_n; i++) {
          Move m = pick_next_move(pc_moves, pc_scores, pc_n, i);
          if (!pos.see_ge(m, max_i(0, prob_beta - static_eval))) continue;
          pos.make_move(m, u);
          if (pos.in_check(us)) { pos.unmake_move(m, u); continue; }
          mark_child_acc_dirty(pos, ply, us, m);
          G_S.path_moves[ply] = m;
          G_S.path_pieces[ply] = move_piece(m);
          bool pushed_rep = false;
          if (G_S.rep_top < 1020) { G_S.rep_stack[G_S.rep_top++] = pos.hash; pushed_rep = true; }

          int psc = -qsearch(pos, -prob_beta, -prob_beta + 1, ply + 1);
          if (!G_S.stop_flag && psc >= prob_beta) {
            psc = -alpha_beta(pos, depth - 4, -prob_beta, -prob_beta + 1, ply + 1, !cut_node);
          }
          if (pushed_rep) G_S.rep_top--;
          pos.unmake_move(m, u);
          if (G_S.stop_flag) return 0;
          if (psc >= prob_beta) {
            tt_store(pos.hash, m, psc, static_eval, depth - 3, BOUND_LOWER, ply);
            return psc;
          }
        }
      }
    }
  }

  // IIR
  if (depth >= 4 && tt_move == MOVE_NONE && excluded_move == MOVE_NONE) {
    depth--;
  }

  Move moves[MAX_MOVES];
  int scores[MAX_MOVES];
  int count = pos.generate_moves(moves, false);
  score_moves(pos, moves, scores, count, tt_move, ply, false);

  if (ply + 1 < MAX_PLY) {
    G_S.killers[ply + 1][0] = MOVE_NONE;
    G_S.killers[ply + 1][1] = MOVE_NONE;
  }

  Move quiets_tried[64];
  int n_quiets_tried = 0;
  Move caps_tried[32];
  int n_caps_tried = 0;

  int orig_alpha = alpha;
  int best_score = -INF_SCORE;
  Move best_move = MOVE_NONE;
  int legal = 0;
  int us = pos.side;
  Undo u;

  for (int i = 0; i < count; i++) {
    Move m = pick_next_move(moves, scores, count, i);
    if (m == excluded_move) continue;

    bool is_tac = is_tactical(m);

    if (!root && legal > 0 && best_score > -MATE_IN_MAX) {
      // Late Move Pruning
      if (!pv_node && !in_chk && !is_tac && depth <= 5) {
        int lmp_limit = (3 + depth * depth) / (improving ? 1 : 2);
        if (legal >= lmp_limit) continue;
      }
      // Futility Pruning
      if (!pv_node && !in_chk && !is_tac && depth <= 6 &&
          scores[i] < 8000000 && static_eval + 95 * depth + 110 <= alpha) {
        continue;
      }
      // History Pruning for consistently losing quiet moves at shallow depths
      if (!pv_node && !in_chk && !is_tac && depth <= 3 && scores[i] < -4000 * depth) {
        continue;
      }
      // SEE Pruning (quadratic for quiets so tactical quiet sacrifices aren't pruned!)
      if (depth <= 7) {
        int see_thresh = is_tac ? (-90 * depth) : (-22 * depth * depth);
        if (!pos.see_ge(m, see_thresh)) continue;
      }
    }

    pos.make_move(m, u);
    if (pos.in_check(us)) {
      pos.unmake_move(m, u);
      continue;
    }

    bool gives_chk = pos.in_check(pos.side);
    legal++;

    int ext = 0;
    if (gives_chk && ply < depth * 2 && (depth <= 4 || pos.see_ge(m, 0))) {
      ext = 1;
    } else if (!root && depth >= 7 && m == tt_move && excluded_move == MOVE_NONE &&
               tt_bound != BOUND_UPPER && tt_depth >= depth - 3 && abs_i(tt_score) < MATE_IN_MAX) {
      pos.unmake_move(m, u);
      int s_beta = max_i(-MATE_IN_MAX, tt_score - 2 * depth);
      int s_depth = (depth - 1) / 2;
      int s_score = alpha_beta(pos, s_depth, s_beta - 1, s_beta, ply, cut_node, m);
      if (G_S.stop_flag) return 0;

      if (s_score < s_beta) {
        ext = 1;
        if (!pv_node && s_score < s_beta - 25 && ply < MAX_PLY / 2) ext = 2;
      } else if (s_score >= beta) {
        return s_score;
      } else if (!pv_node && tt_score >= beta) {
        ext = -1;
      }
      pos.make_move(m, u);
    }

    mark_child_acc_dirty(pos, ply, us, m);
    G_S.path_moves[ply] = m;
    G_S.path_pieces[ply] = move_piece(m);
    bool pushed_rep = false;
    if (G_S.rep_top < 1020) { G_S.rep_stack[G_S.rep_top++] = pos.hash; pushed_rep = true; }

    int new_depth = depth - 1 + ext;
    int score = 0;

    if (legal == 1) {
      score = -alpha_beta(pos, new_depth, -beta, -alpha, ply + 1, false);
    } else {
      int r = 0;
      if (depth >= 3 && legal >= (pv_node ? 4 : 3) && !is_tac && !in_chk) {
        r = G_S.lmr_table[min_i(depth, 63)][min_i(legal, 63)];
        if (pv_node) r--;
        if (improving) r--;
        if (gives_chk) r--;
        if (!pv_node && cut_node) r++;
        if (scores[i] >= 8000000) r--;
        int hist_adj = clamp_i(scores[i] / 5000, -2, 2);
        r -= hist_adj;
        r = clamp_i(r, 0, max_i(0, new_depth - 1));
      }

      score = -alpha_beta(pos, new_depth - r, -alpha - 1, -alpha, ply + 1, true);
      if (!G_S.stop_flag && r > 0 && score > alpha) {
        score = -alpha_beta(pos, new_depth, -alpha - 1, -alpha, ply + 1, !cut_node);
      }
      if (!G_S.stop_flag && pv_node && score > alpha && score < beta) {
        score = -alpha_beta(pos, new_depth, -beta, -alpha, ply + 1, false);
      }
    }

    if (pushed_rep) G_S.rep_top--;
    pos.unmake_move(m, u);
    if (G_S.stop_flag) return 0;

    if (!is_tac && n_quiets_tried < 64) quiets_tried[n_quiets_tried++] = m;
    else if (is_tac && n_caps_tried < 32) caps_tried[n_caps_tried++] = m;

    if (score > best_score) {
      best_score = score;
      best_move = m;

      if (score > alpha) {
        alpha = score;

        G_S.pv_table[ply][ply] = m;
        int child_len = G_S.pv_len[ply + 1];
        for (int k = ply + 1; k < child_len; k++) {
          G_S.pv_table[ply][k] = G_S.pv_table[ply + 1][k];
        }
        G_S.pv_len[ply] = child_len;

        if (score >= beta) {
          int bonus = min_i(depth * depth * 32, 2400);
          Move prev_m = (ply > 0) ? G_S.path_moves[ply - 1] : MOVE_NONE;
          int prev_pc = (ply > 0) ? G_S.path_pieces[ply - 1] : 0;
          int prev_to = (prev_m != MOVE_NONE) ? move_to(prev_m) : 0;
          Move prev2_m = (ply > 1) ? G_S.path_moves[ply - 2] : MOVE_NONE;
          int prev2_pc = (ply > 1) ? G_S.path_pieces[ply - 2] : 0;
          int prev2_to = (prev2_m != MOVE_NONE) ? move_to(prev2_m) : 0;

          if (!is_tac) {
            if (G_S.killers[ply][0] != m) {
              G_S.killers[ply][1] = G_S.killers[ply][0];
              G_S.killers[ply][0] = m;
            }
            if (prev_m != MOVE_NONE) G_S.countermove[prev_pc][prev_to] = m;

            int m_pc = move_piece(m);
            int m_from = move_from(m);
            int m_to = move_to(m);
            update_hist(G_S.main_hist[us][m_from][m_to], bonus);
            if (prev_m != MOVE_NONE) update_hist(G_S.cont_hist[prev_pc][prev_to][m_pc][m_to], bonus);
            if (prev2_m != MOVE_NONE) update_hist(G_S.cont_hist[prev2_pc][prev2_to][m_pc][m_to], bonus >> 1);

            for (int q = 0; q < n_quiets_tried - 1; q++) {
              Move qm = quiets_tried[q];
              int qpc = move_piece(qm);
              int qf = move_from(qm);
              int qt = move_to(qm);
              update_hist(G_S.main_hist[us][qf][qt], -bonus);
              if (prev_m != MOVE_NONE) update_hist(G_S.cont_hist[prev_pc][prev_to][qpc][qt], -bonus);
              if (prev2_m != MOVE_NONE) update_hist(G_S.cont_hist[prev2_pc][prev2_to][qpc][qt], -(bonus >> 1));
            }
          } else {
            int cap = move_cap(m);
            int cap_pt = (cap == NO_PIECE) ? NO_PT : (cap % 6);
            update_hist(G_S.cap_hist[move_piece(m)][move_to(m)][cap_pt], bonus);
          }

          for (int c = 0; c < n_caps_tried; c++) {
            Move cm = caps_tried[c];
            if (cm == m) continue;
            int cap = move_cap(cm);
            int cap_pt = (cap == NO_PIECE) ? NO_PT : (cap % 6);
            update_hist(G_S.cap_hist[move_piece(cm)][move_to(cm)][cap_pt], -bonus);
          }
          break;
        }
      }
    }
  }

  if (legal == 0) {
    if (excluded_move != MOVE_NONE) return alpha;
    return in_chk ? (-MATE_SCORE + ply) : draw_score(ply);
  }

  if (excluded_move == MOVE_NONE) {
    Bound b = (best_score >= beta) ? BOUND_LOWER : ((best_score > orig_alpha) ? BOUND_EXACT : BOUND_UPPER);
    tt_store(pos.hash, best_move, best_score, static_eval, depth, b, ply);
  }
  return best_score;
}

static void format_uci(Move m, char* out) {
  if (m == MOVE_NONE) {
    out[0] = '0'; out[1] = '0'; out[2] = '0'; out[3] = '0'; out[4] = 0;
    return;
  }
  int from = move_from(m);
  int to = move_to(m);
  out[0] = char('a' + file_of(from));
  out[1] = char('1' + rank_of(from));
  out[2] = char('a' + file_of(to));
  out[3] = char('1' + rank_of(to));
  if (is_promo(m)) {
    static const char P[] = "??nbrq";
    out[4] = P[promo_pt(m)];
    out[5] = 0;
  } else {
    out[4] = 0;
  }
}

static int write_uint(char* dst, uint64_t v) {
  char tmp[32];
  int n = 0;
  if (v == 0) { dst[0] = '0'; return 1; }
  while (v > 0) {
    tmp[n++] = char('0' + (v % 10ULL));
    v /= 10ULL;
  }
  for (int i = 0; i < n; i++) dst[i] = tmp[n - 1 - i];
  return n;
}

static int write_int(char* dst, int v) {
  if (v < 0) {
    dst[0] = '-';
    return 1 + write_uint(dst + 1, uint64_t(-int64_t(v)));
  }
  return write_uint(dst, uint64_t(v));
}

} // namespace h3

using namespace h3;

extern "C" {

WASM_EXPORT void h3_init(void) {
  init_tables();
  init_lmr();
}

WASM_EXPORT void h3_clear_tt(void) {
  memset(G_S.tt, 0, sizeof(G_S.tt));
  memset(G_S.main_hist, 0, sizeof(G_S.main_hist));
  memset(G_S.cap_hist, 0, sizeof(G_S.cap_hist));
  memset(G_S.cont_hist, 0, sizeof(G_S.cont_hist));
  memset(G_S.countermove, 0, sizeof(G_S.countermove));
  G_S.tt_gen = 0;
}

WASM_EXPORT char* h3_get_io_ptr(void) {
  return G_S.io_buf;
}

WASM_EXPORT int h3_eval_fen(void) {
  h3_init();
  Position pos;
  if (!pos.load_fen(G_S.io_buf)) return 0;
  refresh_accumulator(pos, G_S.acc_stack[0]);
  return evaluate(pos, 0);
}

static uint64_t perft_rec(Position& pos, int depth) {
  if (depth <= 0) return 1ULL;
  Move moves[MAX_MOVES];
  int n = pos.generate_moves(moves);
  uint64_t cnt = 0;
  Undo u;
  int us = pos.side;
  for (int i = 0; i < n; i++) {
    pos.make_move(moves[i], u);
    if (!pos.in_check(us)) {
      cnt += (depth == 1) ? 1ULL : perft_rec(pos, depth - 1);
    }
    pos.unmake_move(moves[i], u);
  }
  return cnt;
}

WASM_EXPORT uint64_t h3_perft(int depth) {
  h3_init();
  Position pos;
  if (!pos.load_fen(G_S.io_buf)) return 0ULL;
  return perft_rec(pos, depth);
}

WASM_EXPORT int h3_search(int max_depth, int time_budget_ms, int prior_count, int contempt_cp) {
  h3_init();

  char* cur = G_S.io_buf;
  G_S.rep_top = 0;
  Position pos;

  char* nl = cur;
  while (*nl && *nl != '\n' && *nl != '\r') nl++;
  char saved = *nl;
  *nl = 0;
  bool ok = pos.load_fen(cur);
  *nl = saved;
  if (!ok) {
    G_S.io_buf[0] = '0'; G_S.io_buf[1] = '0'; G_S.io_buf[2] = '0'; G_S.io_buf[3] = '0'; G_S.io_buf[4] = 0;
    return 4;
  }

  if (saved != 0 && prior_count > 0) {
    char* p = nl;
    while (*p == '\n' || *p == '\r') p++;
    Position hp;
    for (int k = 0; k < prior_count && *p && G_S.rep_top < 900; k++) {
      char* eol = p;
      while (*eol && *eol != '\n' && *eol != '\r') eol++;
      char sv = *eol;
      *eol = 0;
      if (*p && hp.load_fen(p)) {
        G_S.rep_stack[G_S.rep_top++] = hp.hash;
      }
      *eol = sv;
      p = eol;
      while (*p == '\n' || *p == '\r') p++;
    }
  }
  G_S.rep_prior_end = G_S.rep_top;
  G_S.rep_stack[G_S.rep_top++] = pos.hash;

  G_S.tt_gen = uint8_t((G_S.tt_gen + 1) & 63u);
  for (int p = 0; p < MAX_PLY + 4; p++) {
    G_S.killers[p][0] = MOVE_NONE;
    G_S.killers[p][1] = MOVE_NONE;
  }
  for (int c = 0; c < 2; c++)
    for (int f = 0; f < 64; f++)
      for (int t = 0; t < 64; t++)
        G_S.main_hist[c][f][t] >>= 1;

  refresh_accumulator(pos, G_S.acc_stack[0]);
  G_S.acc_dirty_move[0] = MOVE_NONE;
  G_S.eval_stack[0] = evaluate(pos, 0);

  G_S.start_ms = now_ms();
  double budget = double(max_i(10, time_budget_ms));
  G_S.hard_ms = budget;
  G_S.soft_ms = budget * 0.78;
  G_S.nodes = 0;
  G_S.seldepth = 0;
  G_S.contempt = contempt_cp;
  G_S.stop_flag = false;

  Move legal_moves[MAX_MOVES];
  int raw_n = pos.generate_moves(legal_moves, false);
  Move best_move = MOVE_NONE;
  int n_legal = 0;
  Undo u;
  int us = pos.side;
  for (int i = 0; i < raw_n; i++) {
    pos.make_move(legal_moves[i], u);
    bool ok_mv = !pos.in_check(us);
    pos.unmake_move(legal_moves[i], u);
    if (ok_mv) {
      if (best_move == MOVE_NONE) best_move = legal_moves[i];
      n_legal++;
    }
  }

  if (n_legal == 0) {
    G_S.io_buf[0] = '0'; G_S.io_buf[1] = '0'; G_S.io_buf[2] = '0'; G_S.io_buf[3] = '0'; G_S.io_buf[4] = 0;
    return 4;
  }

  int target_depth = clamp_i(max_depth, 1, 48);
  if (n_legal == 1) target_depth = min_i(target_depth, 2);

  int best_score = 0;
  int completed_depth = 0;
  int stability = 0;
  Move prev_best = MOVE_NONE;
  int prev_score = 0;

  for (int d = 1; d <= target_depth; d++) {
    int alpha = -INF_SCORE;
    int beta = INF_SCORE;
    int delta = 16;

    if (d >= 4 && abs_i(prev_score) < MATE_IN_MAX) {
      alpha = max_i(-INF_SCORE, prev_score - delta);
      beta = min_i(INF_SCORE, prev_score + delta);
    }

    int score = 0;
    while (true) {
      score = alpha_beta(pos, d, alpha, beta, 0, false);
      if (G_S.stop_flag) break;
      if (score <= alpha) {
        beta = (alpha + beta) / 2;
        alpha = max_i(-INF_SCORE, alpha - delta);
        delta += delta / 2 + 8;
      } else if (score >= beta) {
        beta = min_i(INF_SCORE, beta + delta);
        delta += delta / 2 + 8;
      } else {
        break;
      }
      if (delta > 1500) {
        alpha = -INF_SCORE;
        beta = INF_SCORE;
      }
    }

    if (G_S.stop_flag) break;

    if (G_S.pv_len[0] > 0 && G_S.pv_table[0][0] != MOVE_NONE) {
      best_move = G_S.pv_table[0][0];
      best_score = score;
      completed_depth = d;
    }

    if (best_move == prev_best) stability++;
    else stability = 0;

    double elapsed = now_ms() - G_S.start_ms;
    double factor = 1.0;
    if (stability >= 4) factor *= 0.72;
    else if (stability == 0 && d >= 5) factor *= 1.25;
    if (d >= 5 && score < prev_score - 35) factor *= 1.25;
    double limit_ms = G_S.soft_ms * factor;
    if (limit_ms > budget * 0.94) limit_ms = budget * 0.94;

    prev_best = best_move;
    prev_score = best_score;

    if (elapsed >= limit_ms) break;
    if (abs_i(best_score) >= MATE_IN_MAX && d >= 6) break;
  }

  int elapsed_i = max_i(1, int(now_ms() - G_S.start_ms));

  char* out = G_S.io_buf;
  int p = 0;
  format_uci(best_move, out);
  while (out[p]) p++;
  out[p++] = ' ';
  p += write_int(out + p, best_score);
  out[p++] = ' ';
  p += write_int(out + p, completed_depth);
  out[p++] = ' ';
  p += write_uint(out + p, G_S.nodes);
  out[p++] = ' ';
  p += write_int(out + p, G_S.seldepth);
  out[p++] = ' ';
  p += write_int(out + p, elapsed_i);
  out[p] = 0;
  return p;
}

} // extern "C"
