import AuthForm from "@/app/components/auth-form";
import AuthPage from "@/app/components/auth-page";
import { forgotPasswordAction } from "@/lib/auth/actions";

export default function ForgotPasswordPage() {
  return (
    <AuthPage
      eyebrow="ACCOUNT RECOVERY"
      title="Reset your password."
      description="Enter the email address you used to register. We’ll send a secure reset link if an account matches."
      footerText="Remembered your password?"
      footerHref="/login"
      footerLabel="Back to sign in"
    >
      <AuthForm mode="forgot" action={forgotPasswordAction} />
    </AuthPage>
  );
}
