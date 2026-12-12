#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <vector>
#include <string>
#include <random>
#include <unordered_set>
#include "h3_board.hpp"

using namespace h3;

uint64_t perft(Position& pos, int depth) {
  if (depth == 0) return 1ULL;
  Move moves[MAX_MOVES];
  int n = pos.generate_moves(moves);
  uint64_t nodes = 0;
  Undo u;
  int us = pos.side;
  for (int i = 0; i < n; i++) {
    pos.make_move(moves[i], u);
    if (!pos.in_check(us)) {
      if (depth == 1) nodes += 1ULL;
      else nodes += perft(pos, depth - 1);
    }
    pos.unmake_move(moves[i], u);
  }
  return nodes;
}

static std::string fen_from_pos(const Position& pos) {
  static const char* PCHR = "PNBRQKpnbrqk";
  std::string out;
  for (int r = 7; r >= 0; r--) {
    int empty = 0;
    for (int f = 0; f < 8; f++) {
      int pc = pos.board[make_sq(r, f)];
      if (pc == NO_PIECE) {
        empty++;
      } else {
        if (empty > 0) { out.push_back('0' + empty); empty = 0; }
        out.push_back(PCHR[pc]);
      }
    }
    if (empty > 0) out.push_back('0' + empty);
    if (r > 0) out.push_back('/');
  }
  out.push_back(' ');
  out.push_back(pos.side == WHITE ? 'w' : 'b');
  out.push_back(' ');
  if (pos.castling == 0) {
    out.push_back('-');
  } else {
    if (pos.castling & CASTLE_WK) out.push_back('K');
    if (pos.castling & CASTLE_WQ) out.push_back('Q');
    if (pos.castling & CASTLE_BK) out.push_back('k');
    if (pos.castling & CASTLE_BQ) out.push_back('q');
  }
  out.push_back(' ');
  if (pos.ep_sq < 0) {
    out.push_back('-');
  } else {
    out.push_back('a' + file_of(pos.ep_sq));
    out.push_back('1' + rank_of(pos.ep_sq));
  }
  out += " " + std::to_string(pos.halfmove) + " 1";
  return out;
}

// Returns true if position has no check and no obvious winning capture/promo (quiet leaf)
static bool is_quiet_leaf(Position& pos) {
  if (pos.in_check(pos.side)) return false;
  Move moves[MAX_MOVES];
  int n = pos.generate_moves(moves, true);
  Undo u;
  int us = pos.side;
  for (int i = 0; i < n; i++) {
    Move m = moves[i];
    pos.make_move(m, u);
    bool legal = !pos.in_check(us);
    pos.unmake_move(m, u);
    if (!legal) continue;
    if (is_promo(m) || pos.see_ge(m, 50)) return false;
  }
  return true;
}

// Resolve up to 6 plies of legal captures/check-evasions to reach a quiet position
static bool settle_quiet(Position& pos, std::mt19937_64& rng) {
  for (int step = 0; step < 6; step++) {
    if (pos.is_insufficient_material()) return false;
    bool chk = pos.in_check(pos.side);
    Move moves[MAX_MOVES];
    int n = pos.generate_moves(moves, !chk);
    Move best = MOVE_NONE;
    int best_score = -100000;
    Undo u;
    int us = pos.side;
    int legal_cnt = 0;
    for (int i = 0; i < n; i++) {
      Move m = moves[i];
      pos.make_move(m, u);
      bool legal = !pos.in_check(us);
      pos.unmake_move(m, u);
      if (!legal) continue;
      legal_cnt++;
      if (!chk) {
        if (!is_promo(m) && !pos.see_ge(m, 50)) continue;
      }
      int sc = 0;
      if (is_promo(m)) sc += 900;
      if (move_cap(m) != NO_PIECE) sc += (move_cap(m) % 6 + 1) * 100 - (move_piece(m) % 6);
      sc += int(rng() % 7);
      if (sc > best_score) {
        best_score = sc;
        best = m;
      }
    }
    if (best == MOVE_NONE) {
      return !chk;
    }
    pos.make_move(best, u);
  }
  return is_quiet_leaf(pos);
}

int main(int argc, char** argv) {
  init_tables();

  if (argc >= 2 && std::string(argv[1]) == "--perft") {
    struct Test { const char* name; const char* fen; int d; uint64_t expected; };
    Test tests[] = {
      {"startpos d1", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 1, 20ULL},
      {"startpos d2", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 2, 400ULL},
      {"startpos d3", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 3, 8902ULL},
      {"startpos d4", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 4, 197281ULL},
      {"startpos d5", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", 5, 4865609ULL},
      {"kiwipete d1", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 1, 48ULL},
      {"kiwipete d2", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 2, 2039ULL},
      {"kiwipete d3", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862ULL},
      {"kiwipete d4", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 4, 4085603ULL},
      {"pos3 d4", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 4, 43238ULL},
      {"pos4 d4", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 4, 422333ULL},
      {"pos5 d4", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 4, 2103487ULL},
    };
    Position pos;
    int fail = 0;
    for (auto& t : tests) {
      pos.load_fen(t.fen);
      uint64_t got = perft(pos, t.d);
      if (got != t.expected) {
        std::printf("FAIL %s: got %llu expected %llu\n", t.name, (unsigned long long)got, (unsigned long long)t.expected);
        fail++;
      } else {
        std::printf("PASS %s: %llu\n", t.name, (unsigned long long)got);
      }
    }
    return fail ? 1 : 0;
  }

  int target = (argc >= 2) ? std::atoi(argv[1]) : 40000;
  std::mt19937_64 rng(2026121107ULL);
  std::unordered_set<uint64_t> seen;
  seen.reserve(target * 2);

  static const char* OPENINGS[] = {
    "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2",
    "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    "rnbqkbnr/ppp1pppp/8/3p4/2PP4/8/PP2PPPP/RNBQKBNR b KQkq - 0 2",
    "rnbqkb1r/pppppppp/5n2/8/2PP4/8/PP2PPPP/RNBQKBNR w KQkq - 1 2",
    "rnbqkbnr/pppp1ppp/4p3/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    "rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2",
    "rnbqkb1r/pppp1ppp/4pn2/8/2PP4/5N2/PP2PPPP/RNBQKB1R w KQkq - 0 3",
    "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3",
    "rnbqkb1r/pp2pppp/3p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R b KQkq - 0 5",
    "r2qkb1r/pp2pppp/2np1n2/1B6/3NP3/2N5/PPP2PPP/R1BQK2R w KQkq - 2 7",
    "rnbq1rk1/ppp1bppp/4pn2/3p4/2PP4/2N2NP1/PP2PPBP/R1BQ1RK1 b - - 4 6",
    "r1bq1rk1/pp3ppp/2nbpn2/3p4/2PP4/1PN2NP1/PB2PPBP/R2Q1RK1 w - - 0 9",
    "2rq1rk1/1p1nbppp/p2pbn2/4p3/4P3/1NN1BP2/PPPQ2PP/2KR1B1R w - - 0 11",
    // Pawn/Rook/Minor endgames
    "8/5pk1/6p1/3P4/5P2/4K3/8/8 w - - 0 1",
    "4r1k1/pp3ppp/2p5/8/3P4/2N2P2/PP3P1P/4R1K1 w - - 0 1",
    "2r3k1/1p3pbp/p2p2p1/3P4/1P2P3/P3BP2/6PP/2R3K1 w - - 0 1",
    "3r2k1/p4ppp/1p6/2p1P3/2P5/1P3P2/P5PP/3R2K1 w - - 0 1",
    "8/2p2pk1/p2p2p1/P2P3p/1P5P/4B1P1/5PK1/2b5 w - - 0 1",
    "8/5pkp/6p1/2pP4/2P5/4K3/5PPP/8 w - - 0 1",
  };

  Position pos;
  int count = 0;
  while (count < target) {
    const char* seed = OPENINGS[rng() % (sizeof(OPENINGS) / sizeof(OPENINGS[0]))];
    pos.load_fen(seed);
    int plies = 2 + int(rng() % 72);

    for (int p = 0; p < plies; p++) {
      Move moves[MAX_MOVES], legal[MAX_MOVES];
      int n = pos.generate_moves(moves);
      int ln = 0;
      Undo u;
      int us = pos.side;
      for (int i = 0; i < n; i++) {
        pos.make_move(moves[i], u);
        if (!pos.in_check(us)) legal[ln++] = moves[i];
        pos.unmake_move(moves[i], u);
      }
      if (ln == 0 || pos.is_insufficient_material() || pos.halfmove >= 80) break;

      Move chosen = legal[rng() % ln];
      // Favor captures slightly (~30%) to span many piece counts & imbalances
      if ((rng() % 100) < 30) {
        for (int tries = 0; tries < 6; tries++) {
          Move cand = legal[rng() % ln];
          if (is_tactical(cand)) { chosen = cand; break; }
        }
      }
      pos.make_move(chosen, u);

      if (p >= 2 && (rng() % 4) == 0 && !pos.is_insufficient_material()) {
        Position copy = pos;
        if (settle_quiet(copy, rng) && !copy.is_insufficient_material()) {
          if (seen.insert(copy.hash).second) {
            std::string f = fen_from_pos(copy);
            std::fwrite(f.data(), 1, f.size(), stdout);
            std::putchar('\n');
            count++;
            if (count >= target) break;
          }
        }
      }
    }
  }
  return 0;
}
