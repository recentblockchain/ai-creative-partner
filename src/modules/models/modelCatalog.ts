import { ModelCatalogEntry } from './types';

/**
 * Curated model catalog.
 *
 * Selection rule: original model developer must be based outside China.
 *
 * IMPORTANT — network access note: this catalog was authored in a
 * development sandbox whose egress policy blocks huggingface.co entirely
 * (confirmed: `EGRESS_BLOCKED` on huggingface.co during this session). That
 * means the download URL, exact file size and SHA-256 checksum below could
 * NOT be fetched or independently verified from Hugging Face in this
 * session. Per the project's own rule against inventing checksums or URLs,
 * those fields are left unset rather than guessed, and `verification.status`
 * is `'unverified'`.
 *
 * Before this entry is used to power an in-app download, someone with
 * working network access to huggingface.co must:
 *   1. Open the quantization publisher's repo for Llama 3.2 1B Instruct GGUF
 *      and confirm it exists and lists a GGUF file.
 *   2. Copy the exact `resolve/main/<file>.gguf` URL and the file's
 *      published SHA-256 (Hugging Face shows this on the file page) into
 *      `downloadUrl` and `sha256` below.
 *   3. Flip `verification.status` to `'verified'` and update the note.
 * Until then, the app's Models screen only supports installing this model
 * (or any other GGUF) via manual file import, which needs no URL at all.
 */
export const MODEL_CATALOG: ModelCatalogEntry[] = [
  {
    id: 'llama-3.2-1b-instruct-q4_k_m',
    displayName: 'Llama 3.2 1B Instruct (Q4_K_M)',
    description:
      'Small instruction-tuned model from Meta, suitable for on-device testing on ' +
      'phones with limited RAM. Good first model to verify the offline inference ' +
      'pipeline end to end before installing anything larger.',
    // Llama 3.2's architecture supports up to 131072 tokens of context, but
    // the app defaults new chats to a much smaller n_ctx (see
    // src/modules/inference/settings.ts) because the full window needs more
    // KV-cache RAM than most phones can spare.
    contextLength: 131072,
    recommendedRamBytes: 3 * 1024 * 1024 * 1024,
    provenance: {
      originalDeveloper: 'Meta Platforms, Inc.',
      originalDeveloperRegion: 'United States',
      quantizationPublisher:
        'Not confirmed this session — commonly quantized by third-party ' +
        'publishers (e.g. bartowski) on Hugging Face shortly after Meta’s ' +
        'release. Confirm the actual repo before shipping a download link.',
      license: 'Llama 3.2 Community License Agreement (Meta custom license, not OSI-approved)',
      licenseUrl: undefined,
      modelVersion: '3.2',
      quantization: 'Q4_K_M',
      fileSizeBytes: undefined,
      source:
        'Model identity and license name from general knowledge of Meta’s public ' +
        'Llama 3.2 release; not re-fetched from huggingface.co in this session ' +
        '(huggingface.co is blocked by this sandbox’s egress policy).',
    },
    verification: {
      status: 'unverified',
      note:
        'Repo path, exact file name, file size and SHA-256 are unset because they ' +
        'could not be fetched from huggingface.co in this development session. ' +
        'Do not add a downloadUrl/sha256 here without pulling them from the live ' +
        'Hugging Face file page first.',
    },
    downloadUrl: undefined,
    sha256: undefined,
  },
];

export function findCatalogEntry(id: string): ModelCatalogEntry | undefined {
  return MODEL_CATALOG.find((entry) => entry.id === id);
}
