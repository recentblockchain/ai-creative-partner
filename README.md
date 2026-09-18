# Iarthm

Iarthm is a native Android/iOS app (React Native + TypeScript) that runs GGUF
language models **entirely on the device**, using
[`llama.rn`](https://github.com/mybigday/llama.rn) (a React Native binding of
`llama.cpp`). No backend, no account, no remote inference, no analytics.

## Status

Milestone 1 (offline inference: import, load/unload, streamed chat with Stop,
chat-template handling, error handling) and a scoped slice of Milestone 2
(conversation history, per-model settings, context-usage indicator) and
Milestone 3 (an offline-mode toggle and its enforcement gate) are implemented
and pass `npm run typecheck` / `npm run lint` / `npm test` in this
development sandbox. **No Android/iOS build or physical-device test has been
run** — this sandbox has neither an Android SDK nor macOS/Xcode. See
[`docs/STATUS_REPORT.md`](docs/STATUS_REPORT.md) for the precise, itemized
breakdown of what's done, what's untested, and what's not built.

## Start here

- [`docs/SETUP.md`](docs/SETUP.md) — install, verify, and build, with exact
  versions and why they were chosen
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — module layout and design
  decisions
- [`docs/MODEL_PROVENANCE.md`](docs/MODEL_PROVENANCE.md) — the curated model
  catalog and exactly what is/isn't verified about it
- [`docs/DATA_PROTECTION.md`](docs/DATA_PROTECTION.md) — storage, backup,
  export, and deletion behavior, stated plainly
- [`docs/OFFLINE_MODE.md`](docs/OFFLINE_MODE.md) — what the offline-mode
  toggle does and does not cover
- [`docs/RELEASE_ANDROID.md`](docs/RELEASE_ANDROID.md) /
  [`docs/RELEASE_IOS.md`](docs/RELEASE_IOS.md) — release build steps (written
  for a machine that has the required tools; not run in this sandbox)
- [`docs/STATUS_REPORT.md`](docs/STATUS_REPORT.md) — what's complete, what's
  untested, and exact blockers

## Quick start

```bash
npm ci
npm run typecheck && npm run lint && npm test   # verified in this sandbox
npm run android   # needs a device/emulator + Android SDK (not available here)
npm run ios       # needs macOS + Xcode (not available here)
```
