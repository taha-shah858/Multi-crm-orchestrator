# Fallback LLM for Sales Script & Proposal Generation (Colab Pro + OpenAI-Compatible API)

This folder provides the full QLoRA fine-tuning, evaluation, safety testing, Hugging Face export, and demo-serving pipeline for the optional fallback LLM used by **Multi-CRM Orchestrator** (`src/lib/ai/gemini-content.ts`).

## Contents

- `training-dataset.jsonl` — **64 schema-validated ChatML examples** (`16 CALL`, `16 EMAIL`, `16 SMS`, `16 PROPOSAL`) across 16 B2B industries, covering Cold/Warm/Hot/Account-level leads, declined-demo handling, prompt-injection resistance, `[To confirm]` grounding, and zero forbidden currency in proposals.
- `colab_pro_finetune_and_serve.ipynb` — **13-section, 27-cell Colab Pro pipeline** (~50 KB):
  1. Hardware profiling & Unsloth/TRL installation (T4 / L4 / A100)
  2. Experiment configuration, Colab Secrets & optional Google Drive backup
  3. App-mirrored Python validator (same headings, word bounds, and safety rules as `src/lib/ai/gemini-content.ts`)
  4. Dataset validation & stratified 85/15 train/validation split
  5. QLoRA model setup (`r=16, alpha=32`), parameter audit & Matplotlib EDA charts
  6. Baseline (pre-fine-tuning) benchmark on the held-out validation split
  7. QLoRA Supervised Fine-Tuning (`SFTTrainer` + Qwen2.5 assistant-only response masking, cosine LR, best-checkpoint selection)
  8. Train vs. Validation loss & learning rate curves
  9. Post-fine-tuning evaluation & Before-vs-After compliance bar chart + qualitative samples
  10. Adversarial prompt-injection & commercial-pricing safety stress test
  11. Auto-generated Model Card + Hugging Face Hub export (Merged 16-bit + `Q4_K_M` GGUF)
  12. Production-style OpenAI-compatible FastAPI server (`/health`, `/v1/models`, `POST /v1/chat/completions`, Bearer auth, Cloudflare Tunnel or ngrok)
  13. Live end-to-end tunnel self-test (`200 /health`, `401` auth check, and live schema-validated `SMS` + `EMAIL` generation)

## How Priority Works in the App

1. **Gemini (`GEMINI_API_KEY`) is always tried first.**
2. **Fallback LLM (`FALLBACK_LLM_URL`) runs ONLY when Gemini fails** (429 quota, 503 capacity, timeout, network error, invalid output) or `GEMINI_API_KEY` is unset.
3. **Template fallback (`TEMPLATE`)** runs if both Gemini and the fallback LLM are unavailable (or throws an explicit error for strict document generation).
4. Generated drafts are truthfully labeled **`Fallback AI draft`** in the UI.

## Quick Start (Colab Pro)

1. Open `ml/script-fallback/colab_pro_finetune_and_serve.ipynb` in **Google Colab Pro** (T4 / L4 / A100 GPU).
2. Add secrets in Colab **Secrets** (key icon in the left sidebar, toggle **Notebook access** ON):
   - `HF_TOKEN` — Hugging Face **Write** token.
   - `FALLBACK_LLM_API_KEY` — any strong secret you invent (shared with `.env.local`).
   - `NGROK_AUTHTOKEN` *(optional)* — omit to use the built-in zero-signup Cloudflare Quick Tunnel.
3. Set `CONFIG["hf_repo_id"]` in **Section 2** to `"<your-hf-username>/multicrm-script-writer"`.
4. Run **Sections 1–11** once (upload `training-dataset.jsonl` in Section 4) to fine-tune, benchmark, and push your model to Hugging Face Hub.
5. Run **Sections 12–13** to start and self-test your live demo server, then paste the 4 printed `FALLBACK_LLM_*` lines into `.env.local` and restart `npm run dev`.
6. Stop the Colab runtime (**Runtime → Disconnect and delete runtime**) when finished to save compute units. For future demos, run **Sections 1, 2, 3, 12, and 13** only.

## Moving to 24/7 Scale-to-Zero Hosting Later

Because the app speaks standard **OpenAI Chat Completions (`POST /v1/chat/completions`)**, moving your saved Hugging Face model to **Modal**, **Hugging Face Inference Endpoints**, **vLLM**, or **Ollama** requires **zero app code changes** — just update `FALLBACK_LLM_URL`, `FALLBACK_LLM_API_KEY`, and `FALLBACK_LLM_MODEL`.
