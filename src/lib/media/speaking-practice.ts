export const MAX_RECORDING_MS = 30000;
export const MIN_RECORDING_MS = 500;

export function chooseAudioMime(isSupported: (mime: string) => boolean): string | undefined {
  return ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"].find(isSupported);
}

export function microphoneError(error: unknown): string {
  const name = typeof error === "object" && error !== null && "name" in error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Quyền micro bị từ chối. Cho phép micro trong trình duyệt rồi thử lại.";
  if (name === "NotFoundError") return "Không tìm thấy micro. Kết nối micro rồi thử lại.";
  if (name === "NotReadableError" || name === "AbortError") return "Micro chưa đọc được hoặc đang được ứng dụng khác sử dụng. Hãy thử lại.";
  return "Không thể ghi âm. Hãy kiểm tra micro hoặc dùng trình duyệt hỗ trợ ghi âm.";
}

export function validRecording(durationMs: number, byteLength: number): boolean {
  return Number.isFinite(durationMs) && durationMs >= MIN_RECORDING_MS && durationMs <= MAX_RECORDING_MS + 1500 &&
    Number.isFinite(byteLength) && byteLength > 0 && byteLength <= 16 * 1024 * 1024;
}
