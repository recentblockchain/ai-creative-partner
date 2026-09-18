/**
 * Provenance and catalog types for GGUF models.
 *
 * Every field here is either a fact we could independently verify, or is
 * explicitly marked unverified. Nothing in this file should be treated as a
 * download source until `verification.status === 'verified'`.
 */

export type VerificationStatus =
  // Repo/file identity, license and size were confirmed against the
  // publisher's own listing in this development session.
  | 'verified'
  // Recorded from general knowledge about the publisher/model but NOT
  // re-confirmed against the live source in this session (for example
  // because network access to the host was blocked). Must be verified
  // before the entry is used for an in-app download.
  | 'unverified';

export interface ModelProvenance {
  /** Organization or person that trained/released the base model. */
  originalDeveloper: string;
  /** Country/region the original developer is based in, per public info. */
  originalDeveloperRegion: string;
  /** Person or org that produced this specific GGUF quantization, if different from the original developer. */
  quantizationPublisher: string;
  /** SPDX identifier or plain-language license name. */
  license: string;
  /** URL to the license text, when known. */
  licenseUrl?: string;
  /** Upstream model version/release label (e.g. "3.2"). */
  modelVersion: string;
  /** Quantization scheme (e.g. "Q4_K_M"). */
  quantization: string;
  /** File size in bytes. Only trust when verification.status === 'verified'. */
  fileSizeBytes?: number;
  /** Where this entry's facts came from (repo id, page, etc). Not a fetch URL by itself. */
  source: string;
}

export interface ModelVerification {
  status: VerificationStatus;
  /** Free-text note on what was or was not checked, and why. */
  note: string;
}

export interface ModelCatalogEntry {
  id: string;
  displayName: string;
  description: string;
  contextLength: number;
  /** Minimum device RAM recommended, in bytes, as a rough heuristic — not a guarantee. */
  recommendedRamBytes: number;
  provenance: ModelProvenance;
  verification: ModelVerification;
  /**
   * Direct HTTPS download URL for the GGUF file. Left undefined when we have
   * not verified a real, working URL — in that case the catalog entry can
   * still be shown for reference, but the in-app downloader must refuse to
   * use it and fall back to "import from file" instead.
   */
  downloadUrl?: string;
  /** SHA-256 of the file, lowercase hex. Only ever set when independently verified. */
  sha256?: string;
}

export type ModelSourceKind = 'imported' | 'downloaded';

export interface InstalledModel {
  /** Stable local id, independent of the catalog (imported models may not be in the catalog at all). */
  id: string;
  /** File name on disk, inside the app's managed models directory. */
  fileName: string;
  /** Absolute path on device storage. */
  filePath: string;
  fileSizeBytes: number;
  sourceKind: ModelSourceKind;
  /** Matches ModelCatalogEntry.id when this model came from the curated catalog. */
  catalogId?: string;
  /** Best-effort display name (catalog name, or the original picked file name). */
  displayName: string;
  /** Provenance snapshot at import/download time, when known. Absent for arbitrary imported files. */
  provenance?: ModelProvenance;
  importedAtIso: string;
  /** Set once the model has been loaded at least once and its metadata inspected. */
  detectedContextLength?: number;
  detectedChatTemplateAvailable?: boolean;
}
