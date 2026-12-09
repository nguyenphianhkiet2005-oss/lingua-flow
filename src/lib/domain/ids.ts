export function createStableId(prefix: string): string {
  const randomId = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  return prefix + "_" + randomId;
}

export function normalizeTerm(value: string): string {
  return value.normalize("NFKC").trim().toLocaleLowerCase();
}
