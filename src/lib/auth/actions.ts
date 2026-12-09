"use server";

import { redirect } from "next/navigation";
import { getSafeRedirectPath } from "@/lib/auth/redirects";
import { getConfiguredSiteOrigin, getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AuthActionState = {
  status: "idle" | "error" | "success";
  message: string;
};

const invalidEmailMessage = "Enter a valid email address.";

function getEmail(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function getPassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  return password.length >= 8 ? password : null;
}

function getConfigurationError() {
  return getPublicSupabaseConfig()
    ? null
    : "Authentication is not configured yet. Add your Supabase URL and publishable key to .env.local, then restart the dev server.";
}

export async function signInAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const configurationError = getConfigurationError();
  if (configurationError) return { status: "error", message: configurationError };

  const email = getEmail(formData);
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { status: "error", message: "Enter a valid email and your password." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { status: "error", message: error.message };

  redirect(getSafeRedirectPath(String(formData.get("next") ?? "")));
}

export async function signUpAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const configurationError = getConfigurationError();
  if (configurationError) return { status: "error", message: configurationError };

  const name = String(formData.get("name") ?? "").trim();
  const email = getEmail(formData);
  const password = getPassword(formData);
  const siteOrigin = getConfiguredSiteOrigin();
  if (name.length < 2) {
    return { status: "error", message: "Your name must be at least 2 characters." };
  }
  if (!email) return { status: "error", message: invalidEmailMessage };
  if (!password) {
    return { status: "error", message: "Use a password with at least 8 characters." };
  }
  if (!siteOrigin) {
    return {
      status: "error",
      message: "Set NEXT_PUBLIC_SITE_URL to your application URL before enabling email verification.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: name },
      emailRedirectTo: new URL("/auth/confirm?next=/dashboard", siteOrigin).toString(),
    },
  });
  if (error) return { status: "error", message: error.message };

  if (data.session) redirect("/dashboard");
  return {
    status: "success",
    message: "Check your email for a verification link to finish creating your account.",
  };
}

export async function forgotPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const configurationError = getConfigurationError();
  if (configurationError) return { status: "error", message: configurationError };

  const email = getEmail(formData);
  if (!email) return { status: "error", message: invalidEmailMessage };
  const siteOrigin = getConfiguredSiteOrigin();
  if (!siteOrigin) {
    return {
      status: "error",
      message: "Set NEXT_PUBLIC_SITE_URL to your application URL before requesting a reset link.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: new URL("/auth/confirm?next=/reset-password", siteOrigin).toString(),
  });
  if (error) return { status: "error", message: error.message };

  return {
    status: "success",
    message: "If an account exists for that email, a password reset link is on its way.",
  };
}

export async function resetPasswordAction(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const configurationError = getConfigurationError();
  if (configurationError) return { status: "error", message: configurationError };

  const password = getPassword(formData);
  const confirmation = String(formData.get("confirmPassword") ?? "");
  if (!password) {
    return { status: "error", message: "Use a password with at least 8 characters." };
  }
  if (password !== confirmation) {
    return { status: "error", message: "The passwords do not match." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) return { status: "error", message: userError.message };
  if (!user) {
    return {
      status: "error",
      message: "This reset link is invalid or expired. Request a new password reset link.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: error.message };

  redirect("/login?passwordUpdated=1");
}

export async function signOutAction() {
  const configurationError = getConfigurationError();
  if (configurationError) redirect("/login?error=configuration");

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(`Unable to sign out: ${error.message}`);
  redirect("/login?loggedOut=1");
}
