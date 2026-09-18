# iOS release instructions

**Not run in this sandbox.** The development sandbox this project was built in
is Linux, with no macOS and no Xcode — confirmed at the start of this session
(`which xcodebuild` returned nothing; `Platform: linux`). None of the steps
below have been executed or verified. They are the correct, standard React
Native 0.82 + CocoaPods procedure, written for the next person with access to
a Mac — treat the first real `pod install` and archive as the actual test.

## Prerequisites

- macOS with Xcode (a recent version compatible with iOS SDK support for
  React Native 0.82 — check React Native's own release notes for the minimum
  Xcode version at the time of building, since this changes across RN
  releases and was not verified in this session)
- CocoaPods (Ruby gems are already declared in this repo's `Gemfile`; this
  session's Linux sandbox had Ruby 3.3.6 installed but never ran `bundle
  install`/`pod install`, since CocoaPods' native build step needs Xcode)
- An Apple Developer Program membership (required for the memory
  entitlements below, and for any real device / TestFlight / App Store
  distribution)

## Install CocoaPods dependencies

```bash
cd ios
bundle install
bundle exec pod install
cd ..
```

## Required capability: increased memory limit (needed to load multi-GB GGUF models)

`llama.rn`'s own documentation recommends the **Increased Memory Limit** and
**Extended Virtual Addressing** capabilities for loading large models on iOS.
This repo includes `ios/Iarthm/Iarthm.entitlements` with both keys already
written out — but **it is not yet linked to the Xcode target**, because doing
that reliably requires Xcode itself (it edits `project.pbxproj` and the
target's `CODE_SIGN_ENTITLEMENTS` build setting in a way that's fragile to do
by hand without Xcode validating it). To finish this:

1. Open `ios/Iarthm.xcworkspace` in Xcode.
2. Select the `Iarthm` target → **Signing & Capabilities**.
3. Click **+ Capability**, add **Increased Memory Limit**.
4. Confirm Xcode picked up `ios/Iarthm/Iarthm.entitlements` (or generated its
   own and you merge the two keys) — either way, both
   `com.apple.developer.kernel.increased-memory-limit` and
   `com.apple.developer.kernel.extended-virtual-addressing` should end up in
   the entitlements file the target actually signs with.
5. Increased Memory Limit requires an Apple Developer Program account (not
   available in this session) — if you don't have one yet, the app will still
   build and run without it, just with the same memory ceiling as any other
   app, which may fail to load larger GGUF models.

## Debug run (Simulator or a registered device)

```bash
npm run ios
```

Note: `llama.rn`'s README states Metal GPU acceleration requires Apple7+ and
is **not supported in the iOS Simulator** — expect CPU-only inference in
Simulator even on a Mac with Apple Silicon.

## Archive for TestFlight / App Store

1. Open `ios/Iarthm.xcworkspace` in Xcode.
2. Select **Any iOS Device (arm64)** as the build destination (not a
   simulator — archiving requires a real-device target).
3. **Product → Archive.**
4. Once archived, use the **Organizer** window's **Distribute App** flow to
   upload to App Store Connect (requires an Apple Developer Program account
   and a valid distribution certificate/provisioning profile — neither
   available in this session).

## Signing

No provisioning profile, distribution certificate, or App Store Connect API
key is committed to this repository, and none should ever be (see
`docs/DATA_PROTECTION.md`). Xcode's automatic signing (Signing & Capabilities
→ "Automatically manage signing") is the simplest path once a Developer
Program account is available; manual signing is only necessary for CI or a
specific existing provisioning profile.

## What still needs a real device to confirm

Everything in `docs/STATUS_REPORT.md`'s "Physical-device checks" section —
none of it can be verified from an Xcode project file alone, and none of it
was verified in this session since no Mac was available.
