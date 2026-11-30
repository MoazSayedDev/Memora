import { useState, type FormEvent } from "react";
import { forgotPassword } from "../api/auth";
import { useMemora } from "../state/MemoraContext";
import AuthLayout from "../layouts/AuthLayout";
import { EmailLinkHeading, getErrorMessage, LogInButton } from "../components/EmailLinkParts";

export default function ForgotPasswordPage() {
  const { t, setAuth } = useMemora();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [validationError, setValidationError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setValidationError(t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا."));
      return;
    }
    setValidationError("");
    setError(null);
    setSubmitting(true);
    try {
      await forgotPassword(email);
      setSuccess(true);
    } catch (requestError) {
      setError(requestError);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout>
      <EmailLinkHeading
        title={t("Forgot your password?", "هل نسيت كلمة المرور؟")}
        description={t(
          "Enter your email address and we’ll send you a reset link.",
          "أدخل بريدك الإلكتروني وسنرسل إليك رابطًا لإعادة التعيين.",
        )}
      />
      {success ? (
        <>
          <p role="status">
            {t(
              "If the account exists, we sent an email",
              "إذا كان الحساب موجودًا، فقد أرسلنا رسالة إلكترونية",
            )}
          </p>
          <LogInButton label={t("Back to log in", "العودة لتسجيل الدخول")} />
        </>
      ) : (
        <form noValidate className="forgot-password-form" onSubmit={submit}>
          <label className="field">
            <span>{t("Email address", "البريد الإلكتروني")}</span>
            <input
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>
          {validationError && (
            <p className="error" role="alert">
              {validationError}
            </p>
          )}
          {error !== null && (
            <p className="error" role="alert">
              {getErrorMessage(error, t)}
            </p>
          )}
          <button className="button outline full" type="submit" disabled={submitting}>
            {submitting
              ? t("Please wait...", "يرجى الانتظار...")
              : t("Send reset link", "إرسال رابط التعيين")}
          </button>
        </form>
      )}
      {!success && (
        <button
          type="button"
          className="text-button forgot-password-link"
          onClick={() => setAuth("login")}
        >
          {t("Back to log in", "العودة لتسجيل الدخول")}
        </button>
      )}
    </AuthLayout>
  );
}
