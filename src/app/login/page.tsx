import { Suspense } from "react";
import AuthForm from "@/app/components/auth-form";
import AuthPage from "@/app/components/auth-page";
import { signInAction } from "@/lib/auth/actions";

type LoginPageProps = {
  searchParams: Promise<{ next?: string; error?: string; passwordUpdated?: string; loggedOut?: string }>;
};

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<div className="auth-loading" role="status">Loading sign in…</div>}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const message = params.error === "configuration"
    ? "Supabase isn’t configured yet. Add the project URL and publishable key to .env.local."
    : params.error === "verification"
      ? "That verification link is invalid or expired. Request a new link and try again."
      : params.passwordUpdated
        ? "Your password was updated. Sign in with your new password."
        : params.loggedOut
          ? "You’ve been signed out."
          : "";

  return (
    <AuthPage
      eyebrow="WELCOME BACK"
      title="Sign in to keep learning."
      description="Pick up where you left off and keep your learning progress in sync."
      footerText="New to LinguaFlow?"
      footerHref="/signup"
      footerLabel="Create an account"
    >
      <AuthForm mode="login" action={signInAction} nextPath={params.next} notice={message} />
    </AuthPage>
  );
}
