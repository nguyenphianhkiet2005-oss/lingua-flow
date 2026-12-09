"use client";

import Link from "next/link";
import { useActionState } from "react";
import type { AuthActionState } from "@/lib/auth/actions";

type AuthAction = (
  state: AuthActionState,
  formData: FormData,
) => Promise<AuthActionState>;

type AuthFormProps = {
  mode: "login" | "signup" | "forgot" | "reset";
  action: AuthAction;
  nextPath?: string;
  notice?: string;
};

const initialState: AuthActionState = { status: "idle", message: "" };

export default function AuthForm({ mode, action, nextPath, notice }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const isSignup = mode === "signup";
  const isLogin = mode === "login";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";
  const showPassword = !isForgot;

  return (
    <form className="auth-form" action={formAction} noValidate>
      {isSignup && (
        <label>
          Full name
          <input name="name" type="text" autoComplete="name" minLength={2} maxLength={80} required />
        </label>
      )}
      {!isReset && (
        <label>
          Email address
          <input name="email" type="email" autoComplete="email" maxLength={254} required />
        </label>
      )}
      {showPassword && (
        <label>
          {isReset ? "New password" : "Password"}
          <input
            name="password"
            type="password"
            autoComplete={isLogin ? "current-password" : "new-password"}
            minLength={8}
            maxLength={128}
            required
          />
        </label>
      )}
      {isReset && (
        <label>
          Confirm new password
          <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>
      )}
      {isLogin && (
        <div className="auth-form-meta">
          <span>Use your LinguaFlow account details.</span>
          <Link href="/forgot-password">Forgot password?</Link>
        </div>
      )}
      {nextPath && <input type="hidden" name="next" value={nextPath} />}
      {notice && <p className="auth-message success" role="status">{notice}</p>}
      {state.message && (
        <p className={`auth-message ${state.status}`} role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      )}
      <button className="auth-submit" type="submit" disabled={pending}>
        {pending ? "Please wait…" : isSignup ? "Create account" : isLogin ? "Sign in" : isForgot ? "Send reset link" : "Update password"}
      </button>
    </form>
  );
}
