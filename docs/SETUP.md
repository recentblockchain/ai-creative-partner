# Setup guide

This guide covers everything verified from this repository's development sandbox
(Linux container, Node 22.22.2, `npm run typecheck` / `npm run lint` / `npm test`
all pass — see `docs/STATUS_REPORT.md` for exactly what was and was not verified).
Nothing here describes a step that was run on an Android emulator/device or in
Xcode, because neither was available in that sandbox; see
`docs/RELEASE_ANDROID.md` and `docs/RELEASE_IOS.md` for the platform build steps
that still need to be run and confirmed on a machine with those tools.

## Pinned toolchain

| Tool | Version used in development | Notes |
|---|---|---|
| Node.js | 22.22.2 | `package.json` requires `>=20`. llama.rn itself only requires `>=16`; PocketPal AI (the actively-maintained reference app that uses the same `llama.rn` version) requires `>=22.21.0`, which is why Node 22 is recommended. |
| npm | 10.9.7 | Lockfile (`package-lock.json`) is committed; use `npm ci` for reproducible installs. |
| React Native | 0.82.1 | New Architecture only (Old Architecture was not an option — `llama.rn` >= 0.10 requires the New Architecture). |
| React | 19.1.1 | |
| llama.rn | 0.13.0-rc.3 | Pinned to an exact version (not a semver range) because it ships prebuilt native binaries per-version (see below) and because, as of this writing, `llama.rn` has not tagged a stable `0.13.0` — `0.13.0-rc.3` is the same version PocketPal AI's own `package.json` pins, which is the strongest compatibility signal available without a working llama.cpp/GGUF test matrix of our own. |
| Java | OpenJDK 21.0.10 | Needed for the Android Gradle build. |
| Ruby | 3.3.6 | Needed for CocoaPods on iOS. |

Android build config (`android/build.gradle`): `compileSdkVersion`/`targetSdkVersion` 36,
`minSdkVersion` 24 (Android 7.0), `buildToolsVersion` 36.0.0, `ndkVersion` 27.1.12297006 —
all defaults from the React Native 0.82.1 community template; NDK is not actually
required for a normal build because `llama.rn` ships prebuilt `.so` files (see
"How llama.rn's native binaries are obtained" below).

## Why these exact versions

This project was built from scratch (the repository had no prior app code, just
a placeholder README) in a sandbox with **no access to huggingface.co or
dl.google.com** (both blocked by the sandbox's own egress policy — confirmed,
not a bug). That ruled out empirically testing version combinations against a
real device or emulator. Instead of guessing, the exact dependency versions
above were taken from **PocketPal AI's own `package.json`**
(`https://github.com/a-ghorbani/pocketpal-ai`), a real, actively-maintained
open-source app that also wraps `llama.rn` for on-device GGUF inference — the
task brief itself names PocketPal as the reference implementation to adapt.
Reading its manifest was the closest available substitute for our own
compatibility testing; it is not a guarantee, only the best evidence obtainable
in this sandbox. **Whoever runs the first real build should treat that as the
actual compatibility test** and report back if any pin needs adjusting.

Not every PocketPal dependency was carried over — anything for its account
system, cloud sync (Supabase/Firebase/Google Sign-In), or analytics was
deliberately left out, since the task brief prohibits a backend, accounts, and
analytics.

## Install

```bash
git clone <this repo>
cd ai-creative-partner
npm ci
```

`npm ci` (not `npm install`) reproduces the exact locked dependency tree from
`package-lock.json`. This was run successfully in the development sandbox
(885+ packages installed, 0 fatal errors — 7 moderate `npm audit` advisories
remain in transitive dependencies, not yet triaged).

### What happens automatically during install

`llama.rn`'s `postinstall` script downloads prebuilt native binaries (Android
`.so` files for `arm64-v8a`/`x86_64`, and an iOS `.xcframework`) from its own
GitHub Releases, verified against a SHA-256 checksum baked into the package
(`node_modules/llama.rn/install/native-artifacts.json`). This succeeded in the
development sandbox, meaning **the native inference binaries are already
verified and present in `node_modules/llama.rn` after `npm ci`** — a real
Android/iOS build does not need to compile llama.cpp from source or reach
huggingface.co.

## Verify the JavaScript/TypeScript layer (works in any Node environment)

```bash
npm run typecheck   # tsc --noEmit — passes with 0 errors
npm run lint        # eslint . — passes with 0 errors (only stylistic warnings)
npm test            # jest — 24/24 tests passing across 6 suites
```

These three commands need only Node.js — no Android SDK, no Xcode, no device.
They were run and passed in this sandbox and are the right smoke test to run
first after `npm ci` on any machine.

## Android build (needs a machine with the Android SDK — not available in this sandbox)

See `docs/RELEASE_ANDROID.md` for full release/signing steps. Quick start once
the Android SDK, an emulator or device, and `ANDROID_HOME` are set up:

```bash
npm run android          # debug build + install on a connected device/emulator
```

## iOS build (needs macOS with Xcode — not available in this sandbox)

See `docs/RELEASE_IOS.md` for full steps. Quick start once on macOS with Xcode
and CocoaPods installed:

```bash
cd ios && bundle install && bundle exec pod install && cd ..
npm run ios
```

## Adding a model to test with

Milestone 1 supports **importing** a `.gguf` file you already have on the
device — this needs no network access and no verified download URL. In the
app: **Models → Import model file (.gguf)**. See
`docs/MODEL_PROVENANCE.md` for why in-app *downloading* of the recommended
Llama 3.2 1B Instruct model is not wired up yet (a verified download URL and
checksum could not be obtained in this sandbox).

## Project scripts

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript compile check, no output files |
| `npm run lint` | ESLint over the whole project |
| `npm test` | Jest unit tests |
| `npm run android` | Build and run the debug Android app on a connected device/emulator |
| `npm run ios` | Build and run the debug iOS app in the Simulator |
| `npm start` | Start the Metro bundler |
