export function getPublicSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (
    !url ||
    !publishableKey ||
    url.includes("YOUR_PROJECT_ID") ||
    publishableKey.includes("REPLACE_WITH_")
  ) {
    return null;
  }

  return { url, publishableKey };
}

export function getConfiguredSiteOrigin() {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL;
  if (!configuredOrigin) {
    return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
  }

  try {
    const url = new URL(configuredOrigin);
    if (
      url.protocol === "https:" ||
      (process.env.NODE_ENV !== "production" &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1"))
    ) {
      return url.origin;
    }
  } catch {
    return null;
  }

  return null;
}
