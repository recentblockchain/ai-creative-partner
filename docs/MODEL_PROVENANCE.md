# Model provenance

This document explains how `src/modules/models/modelCatalog.ts` was populated
and exactly what is and is not verified. Source of truth for the machine-
readable version of everything below is that file — this document explains
the reasoning behind it.

## Selection rule

Per the task brief, catalog entries are restricted to models whose **original
developer is based outside China**. Only one model is in the catalog so far
(see "Why only one model" below).

## Current catalog entry: Llama 3.2 1B Instruct

| Field | Value | Status |
|---|---|---|
| Original developer | Meta Platforms, Inc. | General knowledge, not re-verified this session |
| Developer region | United States | General knowledge, not re-verified this session |
| Model version | Llama 3.2 | General knowledge, not re-verified this session |
| License | Llama 3.2 Community License Agreement (Meta's own custom license, not OSI-approved) | General knowledge, not re-verified this session |
| Quantization | Q4_K_M | Chosen as a common, reasonable-quality/size tradeoff for a 1B model; **not** tied to a confirmed file |
| Quantization publisher | Not confirmed | See below |
| File size | Not set | See below |
| SHA-256 | Not set | See below |
| Download URL | Not set | See below |
| Context length (architecture) | 131072 | General knowledge of the Llama 3.2 architecture, not re-verified |

### Why the download URL, file size, and checksum are blank

This app was built in a development sandbox whose **egress policy blocks
`huggingface.co` outright** — confirmed directly:

```
WebFetch https://huggingface.co/api/models/bartowski/Llama-3.2-1B-Instruct-GGUF
→ {"error_type":"EGRESS_BLOCKED","domain":"huggingface.co", ...}
```

This is an organizational policy decision on the sandbox, not a bug to route
around (and the operating rules for this session explicitly say not to try).
It meant there was no way to fetch a real GGUF file listing, confirm which
repository actually hosts a Llama 3.2 1B Instruct quantization, or copy a real
SHA-256 checksum. The task's own rules are explicit: **do not invent download
URLs, checksums, licensing permissions, or device compatibility.** So those
fields are left unset in `modelCatalog.ts` rather than filled with a plausible
guess, and `ModelCatalogEntry.verification.status` is `'unverified'` with a
note explaining exactly this.

`quantizationPublisher` is similarly left as an explicit "not confirmed"
string rather than naming a specific Hugging Face account, even though
third-party quantizers (for example bartowski) are well known to publish
Llama GGUF conversions quickly after a release — naming one without
confirming the actual repository would be exactly the kind of unverified
specific claim the task rules prohibit.

### What this means for the app

Because there is no verified `downloadUrl`, the in-app "download this model"
button is **not implemented** — showing one that doesn't work, or that points
at a guessed URL, would be worse than not having it. Instead, `ModelsScreen`
shows the catalog entry (developer, license, the verification note above) and
tells the user to download a Llama 3.2 1B Instruct GGUF file themselves from a
source they trust, then use **Import model file (.gguf)**, which needs no URL
at all and is fully implemented (file picker → copy into app storage → GGUF
magic-byte validation → registration).

### Handoff: how to actually verify and wire up the download

Whoever next has network access to huggingface.co should:

1. Open a quantization publisher's Llama 3.2 1B Instruct GGUF repository (for
   example, search Hugging Face for `Llama-3.2-1B-Instruct-GGUF`) and confirm
   it exists, lists the license, and has a `Q4_K_M` (or chosen quantization)
   `.gguf` file.
2. Copy the exact `https://huggingface.co/<repo>/resolve/main/<file>.gguf`
   URL and the file's published SHA-256 (Hugging Face shows this on the file's
   page) into `downloadUrl` and `sha256` in `modelCatalog.ts`.
3. Record the real file size in `fileSizeBytes`.
4. Set `quantizationPublisher` to the actual repo owner.
5. Flip `verification.status` to `'verified'` and update the note.
6. Only then wire a "Download" button in `ModelsScreen` to that URL, through
   `modules/network/NetworkControl.guardedFetch` / a download manager that
   respects offline mode (per `docs/OFFLINE_MODE.md`) and verifies the SHA-256
   of the downloaded file before registering it as an installed model.

### Why only one model

Given the sandbox's inability to verify any Hugging Face repository at all,
adding more catalog entries would only have multiplied the number of
unverified/placeholder fields without adding real value. One clearly-labeled
entry, with the reasoning above written down, seemed more honest than a longer
list carrying the same caveat repeated N times.
