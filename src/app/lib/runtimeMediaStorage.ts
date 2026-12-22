export const RUNTIME_MEDIA_BYTES_LIMIT = 16 * 1024 * 1024;
export type RuntimeMediaStorage = {
  blob?: Blob;
  blobBytes?: ArrayBuffer;
  blobType?: string;
};

/** Only used when the Blob write fails; large files are never copied into memory. */
export async function encodeRuntimeMediaBytes(blob: Blob): Promise<{ blobBytes: ArrayBuffer; blobType: string }> {
  if (blob.size > RUNTIME_MEDIA_BYTES_LIMIT) throw new Error("Media exceeds bounded byte fallback.");
  return { blobBytes: await blob.arrayBuffer(), blobType: blob.type };
}

/** Old Blob records remain readable. No rewrite or migration on read. */
export function restoreRuntimeMediaBlob(record: RuntimeMediaStorage): Blob | undefined {
  if (record.blob instanceof Blob) return record.blob;
  if (record.blobBytes instanceof ArrayBuffer && record.blobBytes.byteLength <= RUNTIME_MEDIA_BYTES_LIMIT) {
    return new Blob([record.blobBytes], { type: record.blobType ?? "" });
  }
  return undefined;
}
