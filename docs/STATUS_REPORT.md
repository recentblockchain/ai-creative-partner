# Status report

This is a from-scratch build in a single development session. The repository
contained no prior app code (just a placeholder `README.md`), so there was no
PocketPal fork to adapt — per the task's own instructions, a minimal project
was built instead, using PocketPal AI's `package.json` only as a reference for
a verified-compatible dependency set (see `docs/SETUP.md`).

**Read this section first if you read nothing else:** every automated check
below (`npm run typecheck`, `npm run lint`, `npm test`) was actually run in
this session and the output is quoted, not paraphrased. Every physical-device
and Gradle/Xcode build item is explicitly marked **not run** — this sandbox
has no Android SDK, no macOS/Xcode, and no physical device, and the two
external hosts needed to verify the rest (`huggingface.co` for model
checksums, `dl.google.com` for the Android SDK) are both blocked by this
sandbox's own egress policy. Nothing below claims a build succeeded, a device
test passed, or a benchmark number that wasn't actually measured.

## Environment this was built in

- Linux container (Ubuntu 24.04), Node.js 22.22.2, npm 10.9.7, OpenJDK
  21.0.10, Ruby 3.3.6, git 2.43.0
- **No** `ANDROID_HOME`, **no** Android SDK, **no** `adb`, **no** Xcode/macOS,
  **no** CocoaPods run, **no** Watchman, **no** connected/emulated device
- Outbound network goes through a policy-enforcing proxy. Confirmed blocked
  during this session: `huggingface.co` (`EGRESS_BLOCKED`, confirmed via a
  direct request) and `dl.google.com` (`403` from the proxy on a direct
  `curl`). `registry.npmjs.org` and GitHub raw content were reachable and
  used for dependency installation and version research.

## Automated checks — actually run, output below

```
$ npm run typecheck
> tsc --noEmit
(no output — 0 errors)

$ npm run lint
✖ 40 problems (0 errors, 40 warnings)
(all 40 are react-native/no-inline-styles style warnings, not correctness issues)

$ npm test
Test Suites: 6 passed, 6 total
Tests:       24 passed, 24 total
```

24 tests across 6 suites, covering: GGUF magic-byte validation, model import
(extension check, free-space check, header validation, successful
registration), native-error classification (OOM / bad-format / generic),
the memory heuristic, the offline-mode network gate (including its
subscriber notifications), and conversation persistence (create/append/
auto-title/rename/delete/search/markdown export). `npm ci` was also run
successfully (885+ packages, 0 fatal errors; 7 moderate `npm audit`
advisories in transitive dependencies remain untriaged).

These checks need only Node.js and were run directly in this sandbox. They
are real evidence the TypeScript compiles, passes lint, and that the pure
logic (not the native bridge, which cannot be exercised without a device) is
correct.

## Milestone 1 — offline inference: implemented, unit-tested, NOT device-tested

| Requirement | Status |
|---|---|
| Model import via file picker | Implemented (`modules/models/modelStorage.ts`, `@react-native-documents/picker`). Extension check, free-space check, GGUF magic-byte validation, copy into app storage, registration — all unit-tested. |
| Persistent model storage | Implemented — files live under the app document directory; registry in AsyncStorage. Not device-tested (relies on real `@dr.pogodin/react-native-fs` native module, which cannot run outside a built app). |
| Load/unload a model | Implemented (`modules/inference/LlamaEngine.ts`, wraps `llama.rn`'s `initLlama`/`context.release()`). Not device-tested — this is the one path in the app that most needs real-device verification, since it depends entirely on `llama.rn`'s native bridge. |
| Chat screen, streamed responses, Stop | Implemented (`screens/ChatScreen.tsx`), using `context.completion(..., onToken)` and `context.stopCompletion()`. Not device-tested. |
| Correct chat-template handling | Implemented by relying on `llama.rn`'s own Jinja chat-template extraction from the GGUF file (`jinja: true`), not a hand-rolled template — see `docs/ARCHITECTURE.md`. The app surfaces whether a template was found and warns when none was. Not device-tested against a real model's actual template. |
| Useful errors: unsupported file, load failure, insufficient memory | Implemented: extension/magic-byte checks before import (`UnsupportedModelFileError`), native-error classification (`classifyLoadError` → `ModelLoadError`/`InsufficientMemoryError`), and a pre-load memory heuristic warning (`memoryHeuristic.ts`, explicitly documented as an estimate, not a guarantee). All unit-tested for their string-classification logic; the actual native failure modes they classify have not been triggered on a real device. |
| Release build that runs without a dev server or network | **Not verified.** No Android SDK or Xcode in this sandbox means no release build (APK/AAB/IPA) was produced at all. See "Exact blockers" below. |

## Milestone 2 — core application: partially implemented (deliberately scoped down)

Given the environment could not build or test any of this on a device anyway,
effort was spent on a coherent, real slice rather than a wider set of
unverifiable stubs:

| Requirement | Status |
|---|---|
| Local conversation history: rename, search, export, delete | **Implemented** (`modules/conversations/conversationStore.ts`, `screens/HistoryScreen.tsx`), unit-tested. Export writes Markdown and hands it to the OS's native save picker. |
| Per-model generation settings, safe defaults, advanced panel | **Implemented** (`modules/inference/settingsStore.ts`, `screens/ModelSettingsScreen.tsx`) — temperature, top-k/p, max tokens, repeat penalty, context length, thread count, persisted per installed model, with a reset-to-defaults action. Not device-tested. |
| Context usage indicator, explicit over-limit handling | **Implemented** in `ChatScreen`: shows tokens-used/limit after each reply using `llama.rn`'s own `tokens_evaluated`/`tokens_predicted`/`context_full`/`truncated` fields, and shows a warning banner when the context fills. Not device-tested. |
| Onboarding with one recommended model | **Not implemented.** The Models screen shows the one catalog entry with its provenance and a note on why in-app download isn't wired up (see `docs/MODEL_PROVENANCE.md`), but there's no dedicated first-run onboarding flow. |
| Downloads: progress, cancel, resume, integrity check, recovery | **Not implemented.** No verified download URL exists for the one catalog model (huggingface.co was blocked all session — see provenance doc), so building a download manager against a URL that doesn't exist yet would be pure guesswork. `@dr.pogodin/react-native-fs`'s `downloadFile` does support resumable downloads and `hash()` for checksum verification, which is what a real implementation should use once a verified URL exists — noted as a handoff item. |
| Optional editable conversation summaries | **Not implemented.** |
| Markdown, code highlighting, math, table rendering | **Not implemented.** Chat messages currently render as plain selectable text. |
| Screen-reader support, scalable text, accessible touch targets | **Partially implemented**: `accessibilityLabel`/`accessibilityRole`/`accessibilityHint` are set on interactive elements and message bubbles, `maxFontSizeMultiplier` is used instead of fixed font sizes, and `Button` enforces a 44pt minimum touch target. **Not verified with an actual screen reader** (TalkBack/VoiceOver) since that requires a device. |
| Clear state handling on background/OS termination | **Partially implemented, not device-verified.** Each completed chat turn is persisted to disk immediately after generation finishes, so a kill between turns loses nothing. There is **no explicit `AppState` listener** — an in-flight streaming reply is lost (not corrupted, just lost) if the app is killed mid-generation, and the app does not attempt to resume it. This is a real, known gap, not a hidden one. |

## Milestone 3 — offline operation and data protection: partially implemented

| Requirement | Status |
|---|---|
| Inference always local | Implemented by construction — `llama.rn` has no network code path at all. |
| Offline mode blocking app-initiated networking | **Implemented as a gate** (`modules/network/NetworkControl.ts`), toggle visible on the Models screen, unit-tested including subscriber notifications. Honestly scoped in `docs/OFFLINE_MODE.md`: it's an app-level gate every network call is required to route through, not an OS-level firewall, and today there is no download feature yet for it to actually block (see provenance doc) — the gate and its test exist ahead of the feature that will need it. |
| Downloads require deliberate user action outside offline mode | N/A yet — no download feature exists (see above). The design (gate-first) ensures this will hold once one is added. |
| Chats and documents stay on-device | Implemented for chats (see storage module). Documents: N/A, Milestone 4 not implemented. |
| Storage/key/backup/export/deletion documentation | **Written** (`docs/DATA_PROTECTION.md`), stating plainly what is and isn't encrypted, and flagging a real known gap (iOS backup exclusion for the `models/` directory is not yet implemented — Android's `allowBackup="false"` already excludes app data from backup, but iOS has no equivalent applied yet). |
| Credentials/signing keys outside source control | Verified: only the RN template's public debug keystore is committed (`android/app/debug.keystore`, explicitly allowed by `.gitignore`); `keystore.properties` is `.gitignore`d ahead of ever being created; no iOS signing material exists in the repo. |
| Untrusted-input treatment | Model metadata: implemented (magic-byte check before parsing; GGUF header fields are displayed, never executed). Documents/rendered content: N/A, not yet built. |
| No "zero data transmission"/encryption claims beyond what's implemented | Followed throughout `docs/DATA_PROTECTION.md` — it explicitly states no app-level encryption has been added beyond OS defaults. |

## Milestone 4 — local document Q&A: NOT implemented

No code exists for TXT/PDF ingestion, indexing, retrieval, or citation. This
was a deliberate scope decision for this session (see "Why this scope" below),
not an oversight. `modules/documents/` directories are reserved in
`modules/storage/paths.ts` but nothing writes to them yet.

## Milestone 5 — optional voice: NOT implemented

No TTS or STT code exists. Given it was explicitly marked optional and lower
priority than getting Milestone 1–3 genuinely working (rather than broadly
stubbed), it was not started this session.

## Validation — what was and wasn't actually done

| Check | Done? |
|---|---|
| Cold launch + chat with networking disabled | **Not run** — no device. |
| Model import, incomplete downloads, corrupted files, low storage | Corrupted-file and low-storage paths are unit-tested against mocked native modules (`__tests__/modules/modelStorage.test.ts`). Real device behavior (actual OS file picker, actual low-storage condition) **not verified**. Incomplete downloads: N/A, no download feature yet. |
| Generation cancellation, long conversations, backgrounding, restart | Cancellation calls `context.stopCompletion()` — implemented, **not device-tested**. Long-conversation context handling: implemented and unit-testable logic (context-usage indicator), **not device-tested**. Backgrounding/restart: see the Milestone 2 gap noted above. |
| Local history persistence and deletion | Unit-tested thoroughly (`__tests__/modules/conversationStore.test.ts`). |
| Document citation correctness, unsupported-answer behavior | N/A — Milestone 4 not built. |
| Accessibility and release-build operation | Accessibility props are in the code (see Milestone 2 table); **not verified with a real screen reader**. Release-build operation: **not run** (no SDK/Xcode). |
| Upgrades that preserve user data | **Not tested** — would need two real builds installed sequentially on a device. |
| Loading time, time to first token, generation speed, memory — named physical devices | **None measured.** No physical device was available in this session. Fabricating numbers here would violate the task's explicit "never fabricate results" rule, so none are given. Whoever runs this on real hardware should record device model, OS version, model file, and the four metrics, and this section should be replaced with real numbers rather than added to. |

## Exact blockers (for whoever continues this)

1. **No Android SDK, and `dl.google.com` is blocked by sandbox policy.**
   Cannot install SDK platform/build-tools, so cannot run `./gradlew
   assembleRelease`/`bundleRelease`, cannot verify the app even compiles as a
   native Android app, let alone run it. Fix: run `docs/RELEASE_ANDROID.md`
   on a machine with normal internet access and the Android SDK.
2. **No macOS/Xcode.** Cannot run `pod install`, cannot build or archive the
   iOS app, cannot link the memory entitlements file that's already written
   (`ios/Iarthm/Iarthm.entitlements`) to the Xcode target. Fix: run
   `docs/RELEASE_IOS.md` on a Mac.
3. **`huggingface.co` is blocked by sandbox policy.** No real GGUF download
   URL, file size, or SHA-256 could be obtained for the recommended Llama 3.2
   1B Instruct model, so the in-app download feature was not built against a
   guessed URL (guessing would violate the task's own rules). Fix: the
   handoff steps are written out in full in `docs/MODEL_PROVENANCE.md`.
4. **No physical device or emulator.** Every "does it actually run/does
   inference actually produce output/how fast is it" question is open. This
   is the most important gap: Milestone 1 explicitly asks to "prove actual
   offline inference," and the honest answer is that the JS-side code is
   correct as far as static analysis and unit tests can show, but the
   native inference path itself has never actually executed. Fix: build per
   `docs/RELEASE_ANDROID.md`/`docs/RELEASE_IOS.md` on real hardware, then
   work through the Validation table above with a real GGUF file (imported
   via the file picker — no download needed to test this).

## Why this scope (not a longer feature list)

Every additional Milestone 2–5 feature built without any way to run it would
have added unverified surface area without adding verified value — and this
task's own rules are explicit about not claiming success that wasn't actually
demonstrated. The choice made here was: get Milestone 1 (the "prove it"
milestone) as solid as static analysis and unit tests allow, add a real,
coherent, tested slice of Milestone 2/3 (history, settings, context
indicator, the offline gate), write down honestly what's not built and
exactly why, and leave a precise, actionable handoff — rather than a longer
list of screens that look complete but were never exercised once against
real `llama.rn`, a real file picker, or a real device.
