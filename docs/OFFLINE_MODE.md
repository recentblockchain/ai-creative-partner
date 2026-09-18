# Offline mode

## What always runs locally, regardless of the offline-mode toggle

Inference itself. `llama.rn` loads the GGUF file and runs the model
in-process; nothing about generating a chat response touches the network,
whether offline mode is on or off. There is no "online" code path for
inference to fall back to — it doesn't exist.

## What the offline-mode toggle controls

`src/modules/network/NetworkControl.ts` is a single gate:
`assertNetworkAllowed()` throws `NetworkBlockedError` when the user has
offline mode on; `guardedFetch()` wraps `fetch` with that check. The
toggle itself lives on the Models screen and persists in AsyncStorage
(`StorageKeys.offlineMode`), so it survives app restarts.

Every feature that makes an app-initiated network request (model downloads —
Milestone 2, not yet wired to a real URL per `docs/MODEL_PROVENANCE.md`; any
future update check) is required to route through this gate rather than
calling `fetch` directly. Today, nothing in the shipped app actually makes a
network request yet — the gate exists and is tested
(`__tests__/modules/networkControl.test.ts`), and the toggle is visible and
functional in the UI, but there is no download feature calling it yet because
no verified download URL exists (see the provenance doc). This is stated
plainly rather than claiming offline mode "blocks downloads" when there
are none to block yet.

## Enforcement boundary — what this does NOT cover

This is important to state honestly rather than overclaim:

- **This is an app-level gate, not an OS-level firewall.** It only stops
  network calls that go through `NetworkControl`. It cannot prevent a native
  module that makes its own network call outside this gate (none currently
  do — `llama.rn` doesn't, RNFS's `downloadFile` isn't called anywhere yet).
  If a download manager is added later (per the provenance doc's handoff
  steps), it must be built to call `assertNetworkAllowed()` before starting a
  download, and that call site should be covered by a test the same way
  `NetworkControl` itself is.
- **It does not intercept third-party SDK network calls.** There are none in
  this app today (no analytics, no crash reporting, no ad SDK — see
  `docs/DATA_PROTECTION.md`), which is what actually keeps the app's network
  surface to zero right now, not the gate by itself.
- **It is not a sandboxed/VPN-level block.** A device-level firewall or
  Android's per-app "no internet" permission toggle would be a stronger
  guarantee than anything implemented here; Iarthm doesn't request the
  `INTERNET` permission be revoked at the OS level (removing it entirely
  would also break Metro's dev-server connection in debug builds and any
  future legitimate download feature).

## Downloads require deliberate action

Per the task brief, downloads are never automatic. There is no background
update checker, no auto-download of a "recommended" model, and (as above)
currently no download feature at all — installing a model happens only via
the explicit, user-initiated **Import model file** action, which needs no
network access in the first place.
