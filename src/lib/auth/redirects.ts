const ALLOWED_REDIRECTS = new Set([
  "/dashboard",
  "/learn",
  "/vocabulary",
  "/review",
  "/history",
  "/settings",
  "/reset-password",
]);

export function getSafeRedirectPath(value: string | null | undefined) {
  return value && ALLOWED_REDIRECTS.has(value) ? value : "/dashboard";
}
