# Android release instructions

**Not run in this sandbox.** The development sandbox this project was built in
has no Android SDK, no `ANDROID_HOME`, and — critically — its egress policy
blocks `dl.google.com` (confirmed: `curl` to `dl.google.com` returned a `403`
from the proxy, the same kind of organizational policy block as
`huggingface.co`; not something to route around). That means the Android SDK
components themselves cannot be downloaded from this sandbox, so **no Gradle
build has actually been run or verified here.** Everything below is the
correct, standard React Native 0.82 procedure, written so the next person with
a real Android SDK can follow it directly — but treat the first real build as
the actual test, and report back if anything here needs correcting.

## Prerequisites

- Android Studio or the standalone Android SDK command-line tools
- `ANDROID_HOME` (or `ANDROID_SDK_ROOT`) set, with:
  - Platform `android-36` (matches `compileSdkVersion`/`targetSdkVersion` 36
    in `android/build.gradle`)
  - Build-tools `36.0.0`
  - `platform-tools` (for `adb`)
- Java 17 or newer (this repo's dev environment had OpenJDK 21.0.10, which
  works for RN 0.82's Gradle plugin)
- A device or emulator running **`arm64-v8a` or `x86_64`** — see
  "ABI restriction" below; a 32-bit device (`armeabi-v7a`) will not run this
  build.

## ABI restriction (important)

`android/gradle.properties` restricts `reactNativeArchitectures` to
`arm64-v8a,x86_64` because `llama.rn`'s prebuilt native libraries only ship
for those two ABIs (see `node_modules/llama.rn/install/native-artifacts.json`
and its own docs, which state Android support is `arm64-v8a`/`x86_64` only).
Do not widen this back to include `armeabi-v7a`/`x86` — the app would crash on
load on any device using those ABIs since llama.rn simply has no native
library for them.

## Debug build (for local testing)

```bash
npm ci
npm run android     # builds, installs, and launches on a connected device/emulator
```

This uses the committed `android/app/debug.keystore` (the standard, publicly
known React Native debug key — see `docs/DATA_PROTECTION.md`), so it is never
suitable for distribution, only local testing.

## Release build — signing setup (required before an AAB/APK you'd distribute)

1. Generate a release keystore (**do this once, outside the repo, and never
   commit it** — see `docs/DATA_PROTECTION.md`):

   ```bash
   keytool -genkeypair -v -storetype PKCS12 \
     -keystore iarthm-release.keystore \
     -alias iarthm-release-key \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Move `iarthm-release.keystore` outside the repository (or somewhere
   `.gitignore`d — it currently only allows `debug.keystore`, so a same-named
   release keystore placed in `android/app/` would need its own `.gitignore`
   entry, or better, keep it entirely outside the repo and reference it by
   absolute path).

3. Create `android/keystore.properties` (already covered by `.gitignore`, so
   it will not be committed):

   ```properties
   storeFile=/absolute/path/to/iarthm-release.keystore
   storePassword=REPLACE_ME
   keyAlias=iarthm-release-key
   keyPassword=REPLACE_ME
   ```

4. Wire it into `android/app/build.gradle`'s `signingConfigs` (this is not yet
   done in the repo — `release` currently reuses the debug signing config,
   which is correct for local testing but must be changed before any real
   distribution):

   ```gradle
   def keystorePropertiesFile = rootProject.file("keystore.properties")
   def keystoreProperties = new Properties()
   if (keystorePropertiesFile.exists()) {
       keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
   }

   android {
       signingConfigs {
           release {
               storeFile file(keystoreProperties['storeFile'])
               storePassword keystoreProperties['storePassword']
               keyAlias keystoreProperties['keyAlias']
               keyPassword keystoreProperties['keyPassword']
           }
       }
       buildTypes {
           release {
               signingConfig signingConfigs.release
               // ...keep existing minifyEnabled/proguardFiles lines
           }
       }
   }
   ```

5. Also change `applicationId "com.iarthm"` in `android/app/build.gradle` (and
   the matching `namespace`) to a reverse-DNS domain you actually control
   before publishing — `com.iarthm` is a placeholder from this session and
   was never claimed on Google Play.

## Build the APK (direct install/testing, no Play Store)

```bash
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

## Build the AAB (Google Play upload)

```bash
cd android
./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

## Proguard / R8

`enableProguardInReleaseBuilds` is currently `false` in
`android/app/build.gradle` (the RN template default). `android/app/proguard-rules.pro`
already includes the rule `llama.rn` requires (`-keep class com.rnllama.** { *; }`)
in case minification is turned on later — verify a release build still loads
and runs inference correctly after enabling it, since ProGuard/R8 misconfig is
a common source of native-bridge breakage that only shows up at runtime.

## What still needs a real device to confirm

Everything in `docs/STATUS_REPORT.md`'s "Physical-device checks" section:
cold launch and chat with networking disabled, model import, generation
cancellation, backgrounding/restart, memory/perf numbers. None of this can be
verified from a Gradle build alone.
