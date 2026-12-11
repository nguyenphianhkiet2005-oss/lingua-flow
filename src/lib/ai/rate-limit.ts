import type { NextRequest } from "next/server";

type UsageWindow = {
  minuteStartedAt: number;
  minuteCount: number;
  hourStartedAt: number;
  hourCount: number;
};

const requestsByAddress = new Map<string, UsageWindow>();
const minuteLimit = 12;
const hourLimit = 60;
const minuteMs = 60_000;
const hourMs = 60 * minuteMs;
const maxTrackedAddresses = 10_000;

function getClientAddress(request: NextRequest) {
  // Proxy-supplied IP headers are only meaningful after an operator has
  // explicitly configured a trusted proxy. Never treat Origin as identity.
  if (process.env.LINGUAFLOW_TRUSTED_PROXY === "true") {
    const trustedAddress = request.headers.get("x-real-ip")?.trim();
    if (trustedAddress) return trustedAddress.slice(0, 100);
    const forwardedAddress = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (forwardedAddress) return forwardedAddress.slice(0, 100);
  }
  return "untrusted-client";
}

export function checkAiTutorRateLimit(request: NextRequest, now = Date.now()) {
  const address = getClientAddress(request);
  let usage = requestsByAddress.get(address);

  if (!usage) {
    if (requestsByAddress.size >= maxTrackedAddresses) {
      for (const [key, bucket] of requestsByAddress) {
        if (now - bucket.hourStartedAt >= hourMs) requestsByAddress.delete(key);
      }
    }

    if (requestsByAddress.size >= maxTrackedAddresses) {
      return { allowed: false, retryAfter: 60, limit: minuteLimit, remaining: 0 };
    }

    usage = {
      minuteStartedAt: now,
      minuteCount: 0,
      hourStartedAt: now,
      hourCount: 0,
    };
    requestsByAddress.set(address, usage);
  }

  if (now - usage.minuteStartedAt >= minuteMs) {
    usage.minuteStartedAt = now;
    usage.minuteCount = 0;
  }
  if (now - usage.hourStartedAt >= hourMs) {
    usage.hourStartedAt = now;
    usage.hourCount = 0;
  }

  if (usage.minuteCount >= minuteLimit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((usage.minuteStartedAt + minuteMs - now) / 1000)),
      limit: minuteLimit,
      remaining: 0,
    };
  }
  if (usage.hourCount >= hourLimit) {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil((usage.hourStartedAt + hourMs - now) / 1000)),
      limit: hourLimit,
      remaining: 0,
    };
  }

  usage.minuteCount += 1;
  usage.hourCount += 1;

  return {
    allowed: true,
    retryAfter: 0,
    limit: minuteLimit,
    remaining: minuteLimit - usage.minuteCount,
  };
}
