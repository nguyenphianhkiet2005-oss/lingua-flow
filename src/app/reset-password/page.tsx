import AuthForm from "@/app/components/auth-form";
import AuthPage from "@/app/components/auth-page";
import { resetPasswordAction } from "@/lib/auth/actions";

export default function ResetPasswordPage() {
  return (
    <AuthPage
      eyebrow="CHOOSE A NEW PASSWORD"
      title="Make it secure and memorable."
      description="Use at least eight characters. Your new password takes effect as soon as it’s saved."
      footerText="Need another reset link?"
      footerHref="/forgot-password"
      footerLabel="Request a new link"
    >
      <AuthForm mode="reset" action={resetPasswordAction} />
    </AuthPage>
  );
}
