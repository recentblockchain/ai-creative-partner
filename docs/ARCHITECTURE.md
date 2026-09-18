# Architecture

Iarthm is a React Native (TypeScript) app with a native Android project
(`android/`) and a native iOS project (`ios/`), built from the React Native
0.82.1 community template and running the New Architecture (TurboModules +
Fabric — required by `llama.rn` >= 0.10). There is no backend: every module
below runs on-device, and the only network calls the app ever makes are
user-initiated model downloads (Milestone 2, gated by the network-control
module described here).

## Module layout

```
App.tsx                        Root component: theme, storage init, navigation
src/
  theme/                       Light/dark color tokens and ThemeProvider
  navigation/                  React Navigation stack + route param types
  components/                  Shared UI primitives (Button, Banner)
  screens/                     One file per screen (see below)
  modules/
    inference/                 Wraps llama.rn: model load/unload/generate/stop
    models/                    Model catalog, provenance, on-device install/import
    storage/                   Filesystem paths + typed AsyncStorage wrapper
    conversations/             Conversation persistence, search, export
    network/                   NetworkControl: the offline-mode gate
```

This mirrors the task brief's required module split (UI, inference, model
management, local storage, document retrieval, network control) — document
retrieval (`modules/documents/`) is scaffolded in the type system but not
implemented; see `docs/STATUS_REPORT.md`.

## Inference (`src/modules/inference/`)

- **`LlamaEngine.ts`** — a singleton wrapping `llama.rn`'s `initLlama` /
  `LlamaContext.completion` / `LlamaContext.stopCompletion` /
  `LlamaContext.release`. Only one model is ever loaded at a time (mobile RAM
  budgets don't realistically allow more), so "load" and "unload" are
  unambiguous. State changes are broadcast to a small internal listener set;
  `useLlamaEngineState.ts` subscribes React components to it via
  `useSyncExternalStore`.
- **Chat templates**: the engine always calls `context.completion({ messages,
  jinja: true, ... })` rather than hand-building a prompt string. `llama.rn`
  extracts the Jinja chat template embedded in the GGUF file's own metadata
  (the `chat_template` field llama.cpp reads from the GGUF header) and applies
  it — this is the model author's own template, not a guess. After load, the
  UI reads `context.model.chatTemplates` to tell the user whether a template
  was found (`jinja.default` or the legacy `llamaChat` flag) and warns
  explicitly when neither is present, since output quality degrades without
  one.
- **`errors.ts`** — `classifyLoadError` pattern-matches the plain-string
  errors llama.cpp's C++ layer throws (there's no structured error code from
  native) into `InsufficientMemoryError` / `ModelLoadError` / a generic
  fallback, so the UI can show an actionable message instead of a raw native
  string.
- **`memoryHeuristic.ts`** — before loading, compares the model file size plus
  a rough KV-cache estimate against `react-native-device-info`'s
  `getTotalMemory()`/`getUsedMemory()`. This is explicitly a heuristic (mmap
  means a model larger than free RAM doesn't always fail to load, just
  performs badly or risks an OS-level OOM kill that JS cannot catch) — the UI
  copy says "estimate only" and never blocks loading, only warns.
- **`settingsStore.ts`** — per-model generation/context settings
  (temperature, top-k/p, max tokens, repeat penalty, context length, thread
  count), persisted in AsyncStorage keyed by installed-model id, with a
  documented safe-default set (`DEFAULT_GENERATION_SETTINGS` /
  `DEFAULT_CONTEXT_SETTINGS` in `types.ts`).

## Model management (`src/modules/models/`)

- **`modelCatalog.ts`** — the curated list described in
  `docs/MODEL_PROVENANCE.md`. Every entry separates verified facts from
  unverified ones (`ModelVerification.status`); nothing with an unverified
  download URL is wired to an actual download button.
- **`modelStorage.ts`** — model **import**: platform file picker
  (`@react-native-documents/picker`) → free-space check → copy into the app's
  managed `models/` directory (`@dr.pogodin/react-native-fs`) → GGUF magic-byte
  validation (`GGUF` ASCII header) → registration in an AsyncStorage-backed
  installed-model list. This path needs no network access at all, which is
  why it's the fully-working Milestone 1 path even though in-app *downloading*
  from the catalog is not yet wired up (no verified URL — see provenance doc).

## Storage (`src/modules/storage/`)

- **`paths.ts`** — every on-device path Iarthm writes to lives under
  `<app documents>/iarthm/{models,conversations,documents,document-index,exports}`.
  Centralizing this in one file means every other module imports paths rather
  than constructing them, so there is exactly one place that defines "where
  Iarthm's data lives" (relevant to `docs/DATA_PROTECTION.md`).
- **`keyValueStore.ts`** — a thin typed wrapper around
  `@react-native-async-storage/async-storage` with a single `StorageKeys`
  registry, so every persisted key name is declared once instead of scattered
  as string literals.

## Conversations (`src/modules/conversations/`)

One JSON file per conversation under `paths.conversations`, plus a lightweight
search/list index in AsyncStorage (title, preview, a slice of recent message
text, message count, last-updated time) so the History screen doesn't need to
read every conversation file just to render a list. `conversationToMarkdown`
+ `exportConversationToFile` + the document picker's `saveDocuments` power
conversation export without adding a new native dependency.

## Network control (`src/modules/network/NetworkControl.ts`)

A single gate every app-initiated network call is required to go through:
`assertNetworkAllowed()` / `guardedFetch()`. Offline mode is a user-visible
toggle (Models screen) persisted in AsyncStorage; when on,
`NetworkBlockedError` is thrown before any request is attempted. Inference
itself never calls this module at all, because it never touches the network —
`llama.rn` runs entirely on-device regardless of offline mode. See
`docs/OFFLINE_MODE.md` for what this boundary does and does not cover.

## UI / screens (`src/screens/`)

| Screen | Responsibility |
|---|---|
| `ModelsScreen` | Import, list, load/unload, delete installed models; offline-mode toggle; catalog entry with provenance |
| `ChatScreen` | Streamed chat with Stop, context-usage indicator, conversation persistence |
| `HistoryScreen` | List/search/rename/export/delete past conversations |
| `ModelSettingsScreen` | Per-model context + generation settings with safe defaults and a reset button |

Theming (`src/theme/`) is a plain `ColorScheme` token object (no styling
library) with a light and dark palette, switchable by system setting or
explicit user choice, consumed via `useTheme()`. Components use the OS's text
scale (`maxFontSizeMultiplier`, not hardcoded pixel sizes) and a documented
44pt minimum touch target for accessibility.

## What is intentionally not built yet

`src/modules/documents/` (Milestone 4, local document Q&A) and voice
(Milestone 5) are **not implemented** — see `docs/STATUS_REPORT.md` for why
and what the next increment would look like. Nothing in the shipped code
pretends to answer from documents or speak; those features simply don't exist
yet rather than being faked.
