#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <random>
#include <string>
#include <thread>
#include <unordered_set>
#include <vector>
#include "h3_board.hpp"
#include "h3_hce.hpp"

using namespace h3;

static constexpr float K_SCALE = 400.0f;
static constexpr int QA = 255;
static constexpr int QB = 64;

struct Sample {
  uint64_t hash;
  uint16_t stm_feats[32];
  uint16_t ntm_feats[32];
  int16_t hce_feats[HCE_FEATS];
  uint8_t n_feats;
  uint8_t bucket;
  uint8_t phase;
  float weight;
  float target_cp;
  float target_wdl;
};

static bool parse_line(const std::string& line, float sample_weight, Sample& s) {
  size_t tab = line.find('\t');
  if (tab == std::string::npos) return false;
  std::string fen = line.substr(0, tab);
  int white_cp = std::atoi(line.substr(tab + 1).c_str());

  Position pos;
  if (!pos.load_fen(fen.c_str())) return false;

  int stm = pos.side;
  int ntm = stm ^ 1;
  float stm_cp = float(stm == WHITE ? white_cp : -white_cp);
  if (stm_cp > 2400.0f) stm_cp = 2400.0f;
  if (stm_cp < -2400.0f) stm_cp = -2400.0f;

  int nf = 0;
  int k_stm = pos.king_sq[stm];
  int k_ntm = pos.king_sq[ntm];
  for (int sq = 0; sq < 64; sq++) {
    int pc = pos.board[sq];
    if (pc != NO_PIECE && nf < 32) {
      s.stm_feats[nf] = uint16_t(nnue_feature_idx(stm, k_stm, pc, sq));
      s.ntm_feats[nf] = uint16_t(nnue_feature_idx(ntm, k_ntm, pc, sq));
      nf++;
    }
  }
  if (nf < 2) return false;
  s.hash = pos.hash;
  s.n_feats = uint8_t(nf);
  s.bucket = uint8_t(nnue_out_bucket(pos));
  s.phase = uint8_t(game_phase_24(pos));
  extract_hce_features(pos, s.hce_feats);
  s.weight = sample_weight;
  s.target_cp = stm_cp;
  s.target_wdl = 1.0f / (1.0f + std::exp(-stm_cp / K_SCALE));
  return true;
}

struct Params {
  float ft_w[NNUE_INPUTS * NNUE_HIDDEN];
  float ft_b[NNUE_HIDDEN];
  float psqt_w[NNUE_INPUTS * NNUE_BUCKETS];
  float out_w[NNUE_BUCKETS * 2 * NNUE_HIDDEN];
  float out_b[NNUE_BUCKETS];
  float hce_mg[HCE_FEATS]; // scaled in K_SCALE=1 units (raw * 400 = cp)
  float hce_eg[HCE_FEATS];
};

static constexpr size_t NUM_PARAMS =
    NNUE_INPUTS * NNUE_HIDDEN + NNUE_HIDDEN + NNUE_INPUTS * NNUE_BUCKETS +
    NNUE_BUCKETS * 2 * NNUE_HIDDEN + NNUE_BUCKETS + HCE_FEATS * 2;

struct AdamState {
  std::vector<float> m;
  std::vector<float> v;
  AdamState() : m(NUM_PARAMS, 0.0f), v(NUM_PARAMS, 0.0f) {}
};

static inline float clampf(float x, float lo, float hi) {
  return x < lo ? lo : (x > hi ? hi : x);
}

int main(int argc, char** argv) {
  init_tables();
  std::vector<std::string> inputs;
  for (int i = 1; i < argc - 1; i++) inputs.push_back(argv[i]);
  std::string out_header = (argc >= 2) ? argv[argc - 1] : "engine/h3_nnue_weights.hpp";

  std::vector<Sample> all;
  all.reserve(285000);
  std::unordered_set<uint64_t> seen;
  seen.reserve(400000);

  for (const auto& path : inputs) {
    std::ifstream ifs(path);
    std::string line;
    float w = (path.find("labeled") != std::string::npos) ? 0.25f : 1.0f;
    while (std::getline(ifs, line)) {
      if (line.empty()) continue;
      Sample s;
      if (parse_line(line, w, s)) {
        if (seen.insert(s.hash).second) {
          all.push_back(s);
        }
      }
    }
  }

  std::printf("Loaded %zu deduplicated total samples\n", all.size());
  if (all.size() < 1000) return 1;

  std::mt19937 rng(42);
  std::shuffle(all.begin(), all.end(), rng);

  size_t val_count = std::min<size_t>(7000, all.size() / 10);
  size_t train_count = all.size() - val_count;
  std::printf("Train: %zu, Validation: %zu\n", train_count, val_count);

  auto* p = new Params();
  std::memset(p, 0, sizeof(Params));
  std::normal_distribution<float> norm_ft(0.0f, 0.8f / std::sqrt(32.0f));
  std::normal_distribution<float> norm_out(0.0f, 0.8f / std::sqrt(float(2 * NNUE_HIDDEN)));
  for (int i = 0; i < NNUE_INPUTS * NNUE_HIDDEN; i++) p->ft_w[i] = norm_ft(rng);
  for (int i = 0; i < NNUE_BUCKETS * 2 * NNUE_HIDDEN; i++) p->out_w[i] = norm_out(rng);

  // Initialize classical HCE piece material prior (K_SCALE normalized)
  static constexpr float INIT_MAT[5] = { 0.90f, 3.10f, 3.30f, 5.00f, 9.50f };
  for (int i = 0; i < 5; i++) {
    p->hce_mg[i] = (INIT_MAT[i] * 100.0f) / K_SCALE;
    p->hce_eg[i] = (INIT_MAT[i] * 100.0f) / K_SCALE;
  }
  p->hce_mg[5] = 35.0f / K_SCALE; p->hce_eg[5] = 55.0f / K_SCALE;
  p->hce_mg[HCE_FEATS - 1] = 15.0f / K_SCALE; p->hce_eg[HCE_FEATS - 1] = 10.0f / K_SCALE;

  AdamState adam;
  const int n_threads = 4;
  std::vector<std::vector<float>> t_grads(n_threads, std::vector<float>(NUM_PARAMS, 0.0f));

  const int epochs = 65;
  const int batch_size = 512;
  const float lr_max = 0.0032f;
  const float lr_min = 0.00012f;

  std::vector<size_t> indices(train_count);
  for (size_t i = 0; i < train_count; i++) indices[i] = i;

  auto forward_eval = [&](const Sample& s, const Params* prm) -> float {
    float acc_stm[NNUE_HIDDEN], acc_ntm[NNUE_HIDDEN];
    for (int j = 0; j < NNUE_HIDDEN; j++) {
      acc_stm[j] = prm->ft_b[j];
      acc_ntm[j] = prm->ft_b[j];
    }
    float psqt_stm = 0.0f, psqt_ntm = 0.0f;
    int b = s.bucket;
    for (int k = 0; k < s.n_feats; k++) {
      uint16_t wf = s.stm_feats[k];
      uint16_t bf = s.ntm_feats[k];
      const float* wrow = &prm->ft_w[wf * NNUE_HIDDEN];
      const float* brow = &prm->ft_w[bf * NNUE_HIDDEN];
      for (int j = 0; j < NNUE_HIDDEN; j++) {
        acc_stm[j] += wrow[j];
        acc_ntm[j] += brow[j];
      }
      psqt_stm += prm->psqt_w[wf * NNUE_BUCKETS + b];
      psqt_ntm += prm->psqt_w[bf * NNUE_BUCKETS + b];
    }
    float out = prm->out_b[b] + 0.5f * (psqt_stm - psqt_ntm);
    const float* ow = &prm->out_w[b * 2 * NNUE_HIDDEN];
    for (int j = 0; j < NNUE_HIDDEN; j++) {
      float a0 = clampf(acc_stm[j], 0.0f, 1.0f);
      float a1 = clampf(acc_ntm[j], 0.0f, 1.0f);
      out += a0 * a0 * ow[j] + a1 * a1 * ow[NNUE_HIDDEN + j];
    }
    float mg = 0.0f, eg = 0.0f;
    for (int k = 0; k < HCE_FEATS; k++) {
      float fv = float(s.hce_feats[k]);
      mg += fv * prm->hce_mg[k];
      eg += fv * prm->hce_eg[k];
    }
    float ph = float(s.phase) / 24.0f;
    out += mg * ph + eg * (1.0f - ph);
    return out;
  };

  auto eval_dataset = [&](size_t start, size_t end, double& out_wdl_mse, double& out_cp_mae,
                          bool only_selfplay) {
    double se = 0.0, mae = 0.0, cnt = 0.0;
    for (size_t idx = start; idx < end; idx++) {
      const Sample& s = all[idx];
      if (only_selfplay && s.weight < 0.9f) continue;
      float out = forward_eval(s, p);
      float pred_cp = out * K_SCALE;
      float pred_wdl = 1.0f / (1.0f + std::exp(-out));
      double diff = pred_wdl - s.target_wdl;
      se += diff * diff;
      mae += std::abs(pred_cp - s.target_cp);
      cnt += 1.0;
    }
    out_wdl_mse = se / std::max(1.0, cnt);
    out_cp_mae = mae / std::max(1.0, cnt);
  };

  size_t step_t = 0;
  float best_val_rmse = 1e9f;
  int best_epoch = 0;
  auto* best_p = new Params();
  *best_p = *p;

  static constexpr size_t OFF_FT_W = 0;
  static constexpr size_t OFF_FT_B = NNUE_INPUTS * NNUE_HIDDEN;
  static constexpr size_t OFF_PSQT = OFF_FT_B + NNUE_HIDDEN;
  static constexpr size_t OFF_OUT_W = OFF_PSQT + NNUE_INPUTS * NNUE_BUCKETS;
  static constexpr size_t OFF_OUT_B = OFF_OUT_W + NNUE_BUCKETS * 2 * NNUE_HIDDEN;
  static constexpr size_t OFF_HCE_MG = OFF_OUT_B + NNUE_BUCKETS;
  static constexpr size_t OFF_HCE_EG = OFF_HCE_MG + HCE_FEATS;

  for (int ep = 1; ep <= epochs; ep++) {
    std::shuffle(indices.begin(), indices.end(), rng);
    float progress = float(ep - 1) / float(epochs - 1);
    float lr = lr_min + 0.5f * (lr_max - lr_min) * (1.0f + std::cos(3.14159265f * progress));

    for (size_t b_start = 0; b_start < train_count; b_start += batch_size) {
      size_t b_end = std::min(train_count, b_start + batch_size);
      size_t b_len = b_end - b_start;

      auto worker = [&](int tid) {
        std::vector<float>& g = t_grads[tid];
        std::fill(g.begin(), g.end(), 0.0f);
        float* g_ft_w = g.data() + OFF_FT_W;
        float* g_ft_b = g.data() + OFF_FT_B;
        float* g_psqt = g.data() + OFF_PSQT;
        float* g_out_w = g.data() + OFF_OUT_W;
        float* g_out_b = g.data() + OFF_OUT_B;
        float* g_hce_mg = g.data() + OFF_HCE_MG;
        float* g_hce_eg = g.data() + OFF_HCE_EG;

        uint64_t trng = (uint64_t(ep) * 1000003ULL) ^ (uint64_t(b_start) << 16) ^ uint64_t(tid + 1);
        auto next_bit = [&]() -> bool {
          trng ^= trng >> 12; trng ^= trng << 25; trng ^= trng >> 27;
          return ((trng * 0x2545F4914F6CDD1DULL) >> 56) < 245; // ~95.7% keep rate
        };

        size_t chunk = (b_len + n_threads - 1) / n_threads;
        size_t s0 = b_start + tid * chunk;
        size_t s1 = std::min(b_end, s0 + chunk);

        for (size_t ii = s0; ii < s1; ii++) {
          const Sample& s = all[indices[ii]];
          float acc_stm[NNUE_HIDDEN], acc_ntm[NNUE_HIDDEN];
          for (int j = 0; j < NNUE_HIDDEN; j++) {
            acc_stm[j] = p->ft_b[j];
            acc_ntm[j] = p->ft_b[j];
          }
          float psqt_stm = 0.0f, psqt_ntm = 0.0f;
          int b = s.bucket;
          for (int k = 0; k < s.n_feats; k++) {
            uint16_t wf = s.stm_feats[k];
            uint16_t bf = s.ntm_feats[k];
            const float* wrow = &p->ft_w[wf * NNUE_HIDDEN];
            const float* brow = &p->ft_w[bf * NNUE_HIDDEN];
            for (int j = 0; j < NNUE_HIDDEN; j++) {
              acc_stm[j] += wrow[j];
              acc_ntm[j] += brow[j];
            }
            psqt_stm += p->psqt_w[wf * NNUE_BUCKETS + b];
            psqt_ntm += p->psqt_w[bf * NNUE_BUCKETS + b];
          }

          float act_stm[NNUE_HIDDEN], act_ntm[NNUE_HIDDEN];
          float m0[NNUE_HIDDEN], m1[NNUE_HIDDEN];
          float out = p->out_b[b] + 0.5f * (psqt_stm - psqt_ntm);
          const float* ow = &p->out_w[b * 2 * NNUE_HIDDEN];
          constexpr float INV_KEEP = 1.0f / (245.0f / 256.0f);
          for (int j = 0; j < NNUE_HIDDEN; j++) {
            float k0 = next_bit() ? INV_KEEP : 0.0f;
            float k1 = next_bit() ? INV_KEEP : 0.0f;
            m0[j] = k0; m1[j] = k1;
            float c0 = clampf(acc_stm[j], 0.0f, 1.0f);
            float c1 = clampf(acc_ntm[j], 0.0f, 1.0f);
            act_stm[j] = c0;
            act_ntm[j] = c1;
            out += (c0 * c0 * k0) * ow[j] + (c1 * c1 * k1) * ow[NNUE_HIDDEN + j];
          }
          float mg = 0.0f, eg = 0.0f;
          for (int k = 0; k < HCE_FEATS; k++) {
            float fv = float(s.hce_feats[k]);
            mg += fv * p->hce_mg[k];
            eg += fv * p->hce_eg[k];
          }
          float ph = float(s.phase) / 24.0f;
          out += mg * ph + eg * (1.0f - ph);

          float pred_wdl = 1.0f / (1.0f + std::exp(-out));
          float d_out = s.weight * 2.0f * (pred_wdl - s.target_wdl) * pred_wdl * (1.0f - pred_wdl);

          g_out_b[b] += d_out;
          float* g_ow = &g_out_w[b * 2 * NNUE_HIDDEN];
          float d_acc_stm[NNUE_HIDDEN], d_acc_ntm[NNUE_HIDDEN];

          for (int j = 0; j < NNUE_HIDDEN; j++) {
            float c0 = act_stm[j];
            float c1 = act_ntm[j];
            float k0 = m0[j], k1 = m1[j];
            g_ow[j] += d_out * (c0 * c0 * k0);
            g_ow[NNUE_HIDDEN + j] += d_out * (c1 * c1 * k1);
            float da0 = (acc_stm[j] > 0.0f && acc_stm[j] < 1.0f) ? (d_out * ow[j] * 2.0f * c0 * k0) : 0.0f;
            float da1 = (acc_ntm[j] > 0.0f && acc_ntm[j] < 1.0f) ? (d_out * ow[NNUE_HIDDEN + j] * 2.0f * c1 * k1) : 0.0f;
            d_acc_stm[j] = da0;
            d_acc_ntm[j] = da1;
            g_ft_b[j] += da0 + da1;
          }

          for (int k = 0; k < HCE_FEATS; k++) {
            float fv = float(s.hce_feats[k]);
            g_hce_mg[k] += d_out * ph * fv;
            g_hce_eg[k] += d_out * (1.0f - ph) * fv;
          }

          for (int k = 0; k < s.n_feats; k++) {
            uint16_t wf = s.stm_feats[k];
            uint16_t bf = s.ntm_feats[k];
            float* g_wrow = &g_ft_w[wf * NNUE_HIDDEN];
            float* g_brow = &g_ft_w[bf * NNUE_HIDDEN];
            for (int j = 0; j < NNUE_HIDDEN; j++) {
              g_wrow[j] += d_acc_stm[j];
              g_brow[j] += d_acc_ntm[j];
            }
            g_psqt[wf * NNUE_BUCKETS + b] += 0.5f * d_out;
            g_psqt[bf * NNUE_BUCKETS + b] -= 0.5f * d_out;
          }
        }
      };

      std::thread ths[n_threads];
      for (int t = 0; t < n_threads; t++) ths[t] = std::thread(worker, t);
      for (int t = 0; t < n_threads; t++) ths[t].join();

      float inv_b = 1.0f / float(b_len);
      float* p_flat = reinterpret_cast<float*>(p);
      step_t++;
      float b1_corr = 1.0f - std::pow(0.9f, float(step_t));
      float b2_corr = 1.0f - std::pow(0.999f, float(step_t));

      auto adam_worker = [&](int tid) {
        size_t chunk = (NUM_PARAMS + n_threads - 1) / n_threads;
        size_t i0 = size_t(tid) * chunk;
        size_t i1 = std::min(NUM_PARAMS, i0 + chunk);
        const float* g0 = t_grads[0].data();
        const float* g1 = t_grads[1].data();
        const float* g2 = t_grads[2].data();
        const float* g3 = t_grads[3].data();
        for (size_t idx = i0; idx < i1; idx++) {
          float g_sum = g0[idx] + g1[idx] + g2[idx] + g3[idx];
          float g_val = g_sum * inv_b;
          if (idx < OFF_FT_B) g_val += 1.5e-5f * p_flat[idx];
          else if (idx >= OFF_PSQT && idx < OFF_OUT_W) g_val += 6.0e-6f * p_flat[idx];
          else if (idx >= OFF_OUT_W && idx < OFF_OUT_B) g_val += 3.0e-5f * p_flat[idx];
          else if (idx >= OFF_HCE_MG) g_val += 2.0e-6f * p_flat[idx];

          float m_new = 0.9f * adam.m[idx] + 0.1f * g_val;
          float v_new = 0.999f * adam.v[idx] + 0.001f * g_val * g_val;
          adam.m[idx] = m_new;
          adam.v[idx] = v_new;
          float m_hat = m_new / b1_corr;
          float v_hat = v_new / b2_corr;
          float updated = p_flat[idx] - lr * m_hat / (std::sqrt(v_hat) + 1e-8f);
          if (idx < OFF_FT_B) updated = clampf(updated, -3.9f, 3.9f);
          else if (idx < OFF_PSQT) updated = clampf(updated, -3.9f, 3.9f);
          else if (idx >= OFF_OUT_W && idx < OFF_OUT_B) updated = clampf(updated, -7.9f, 7.9f);
          p_flat[idx] = updated;
        }
      };
      for (int t = 0; t < n_threads; t++) ths[t] = std::thread(adam_worker, t);
      for (int t = 0; t < n_threads; t++) ths[t].join();
    }

    if (ep == 1 || ep % 5 == 0 || ep == epochs) {
      double tr_mse = 0, tr_mae = 0, va_mse = 0, va_mae = 0;
      eval_dataset(0, std::min<size_t>(4000, train_count), tr_mse, tr_mae, true);
      eval_dataset(train_count, all.size(), va_mse, va_mae, true);
      float va_rmse = float(std::sqrt(va_mse));
      if (va_rmse < best_val_rmse) {
        best_val_rmse = va_rmse;
        best_epoch = ep;
        *best_p = *p;
      }
      std::printf("Epoch %3d | lr=%.5f | sf_train_rmse=%.4f mae=%.1fcp | sf_val_rmse=%.4f mae=%.1fcp\n",
                  ep, lr, std::sqrt(tr_mse), tr_mae, va_rmse, va_mae);
      std::fflush(stdout);
    }
  }

  std::printf("Best epoch: %d (sf_val_rmse=%.4f)\n", best_epoch, best_val_rmse);
  std::printf("Learned HCE MG material (P,N,B,R,Q,Bpair): %.0f %.0f %.0f %.0f %.0f %.0f\n",
              best_p->hce_mg[0]*400, best_p->hce_mg[1]*400, best_p->hce_mg[2]*400,
              best_p->hce_mg[3]*400, best_p->hce_mg[4]*400, best_p->hce_mg[5]*400);
  std::printf("Learned HCE EG material (P,N,B,R,Q,Bpair): %.0f %.0f %.0f %.0f %.0f %.0f\n",
              best_p->hce_eg[0]*400, best_p->hce_eg[1]*400, best_p->hce_eg[2]*400,
              best_p->hce_eg[3]*400, best_p->hce_eg[4]*400, best_p->hce_eg[5]*400);

  std::vector<int16_t> q_ft_w(NNUE_INPUTS * NNUE_HIDDEN);
  std::vector<int16_t> q_ft_b(NNUE_HIDDEN);
  std::vector<int16_t> q_psqt(NNUE_INPUTS * NNUE_BUCKETS);
  std::vector<int16_t> q_out_w(NNUE_BUCKETS * 2 * NNUE_HIDDEN);
  std::vector<int32_t> q_out_b(NNUE_BUCKETS);
  std::vector<int16_t> q_hce_mg(HCE_FEATS);
  std::vector<int16_t> q_hce_eg(HCE_FEATS);

  for (int i = 0; i < NNUE_INPUTS * NNUE_HIDDEN; i++) q_ft_w[i] = int16_t(std::llround(best_p->ft_w[i] * QA));
  for (int i = 0; i < NNUE_HIDDEN; i++) q_ft_b[i] = int16_t(std::llround(best_p->ft_b[i] * QA));
  for (int i = 0; i < NNUE_INPUTS * NNUE_BUCKETS; i++) {
    long long v = std::llround(best_p->psqt_w[i] * K_SCALE);
    q_psqt[i] = int16_t(std::max(-15000LL, std::min(15000LL, v)));
  }
  for (int i = 0; i < NNUE_BUCKETS * 2 * NNUE_HIDDEN; i++) {
    long long v = std::llround(best_p->out_w[i] * QB);
    q_out_w[i] = int16_t(std::max(-32000LL, std::min(32000LL, v)));
  }
  for (int i = 0; i < NNUE_BUCKETS; i++) {
    q_out_b[i] = int32_t(std::llround(best_p->out_b[i] * QB));
  }
  for (int i = 0; i < HCE_FEATS; i++) {
    long long mgv = std::llround(best_p->hce_mg[i] * K_SCALE);
    long long egv = std::llround(best_p->hce_eg[i] * K_SCALE);
    q_hce_mg[i] = int16_t(std::max(-15000LL, std::min(15000LL, mgv)));
    q_hce_eg[i] = int16_t(std::max(-15000LL, std::min(15000LL, egv)));
  }

  std::FILE* fp = std::fopen(out_header.c_str(), "w");
  if (!fp) return 1;

  std::fprintf(fp, "#pragma once\n#include <stdint.h>\n#include \"h3_hce.hpp\"\n\nnamespace h3 {\n\n");
  std::fprintf(fp, "constexpr int NNUE_QA = %d;\n", QA);
  std::fprintf(fp, "constexpr int NNUE_QB = %d;\n", QB);
  std::fprintf(fp, "constexpr int NNUE_SCALE = %d;\n\n", int(K_SCALE));

  auto dump_i16 = [&](const char* name, const int16_t* arr, int count) {
    std::fprintf(fp, "alignas(16) inline constexpr int16_t %s[%d] = {\n", name, count);
    for (int i = 0; i < count; i++) {
      if (i % 16 == 0) std::fprintf(fp, "  ");
      std::fprintf(fp, "%d%s", int(arr[i]), (i + 1 < count ? "," : ""));
      if (i % 16 == 15 || i + 1 == count) std::fprintf(fp, "\n");
    }
    std::fprintf(fp, "};\n\n");
  };

  dump_i16("NNUE_FT_W", q_ft_w.data(), NNUE_INPUTS * NNUE_HIDDEN);
  dump_i16("NNUE_FT_B", q_ft_b.data(), NNUE_HIDDEN);
  dump_i16("NNUE_PSQT_W", q_psqt.data(), NNUE_INPUTS * NNUE_BUCKETS);
  dump_i16("NNUE_OUT_W", q_out_w.data(), NNUE_BUCKETS * 2 * NNUE_HIDDEN);
  dump_i16("HCE_MG_W", q_hce_mg.data(), HCE_FEATS);
  dump_i16("HCE_EG_W", q_hce_eg.data(), HCE_FEATS);

  std::fprintf(fp, "inline constexpr int32_t NNUE_OUT_B[%d] = { ", NNUE_BUCKETS);
  for (int i = 0; i < NNUE_BUCKETS; i++) {
    std::fprintf(fp, "%d%s", q_out_b[i], (i + 1 < NNUE_BUCKETS ? ", " : ""));
  }
  std::fprintf(fp, " };\n\n} // namespace h3\n");
  std::fclose(fp);
  std::printf("Wrote hybrid 4-king-bucket NNUE+HCE weights to %s\n", out_header.c_str());

  delete p;
  delete best_p;
  return 0;
}
