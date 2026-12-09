import AuthForm from "@/app/components/auth-form";
import AuthPage from "@/app/components/auth-page";
import { signUpAction } from "@/lib/auth/actions";

export default function SignupPage() {
  return (
    <AuthPage
      eyebrow="START LEARNING"
      title="Create your learning space."
      description="Save useful words, revisit lessons, and build a language-learning habit."
      footerText="Already have an account?"
      footerHref="/login"
      footerLabel="Sign in"
    >
      <AuthForm mode="signup" action={signUpAction} />
    </AuthPage>
  );
}
