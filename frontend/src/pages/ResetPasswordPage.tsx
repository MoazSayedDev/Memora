import { useState, type FormEvent } from "react";
import { resetPassword } from "../api/auth";
import { useMemora } from "../state/MemoraContext";
import AuthLayout from "../layouts/AuthLayout";
import Icon from "../components/Icon";
import { EmailLinkHeading, getErrorMessage, LogInButton } from "../components/EmailLinkParts";

export default function ResetPasswordPage({ token }: { token: string | null }) {
  const { t } = useMemora();
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [validationError, setValidationError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirmation = String(form.get("confirmPassword") ?? "");
    if (password.length < 8 || password.length > 72) {
      setValidationError(t("Use 8–72 characters.", "استخدم من 8 إلى 72 حرفًا."));
      return;
    }
    if (password !== confirmation) {
      setValidationError(t("Passwords do not match.", "كلمتا المرور غير متطابقتين."));
      return;
    }
    if (!token || token.length !== 64) {
      setError(new Error("This password reset link is invalid or has expired."));
      return;
    }
    setValidationError("");
    setError(null);
    setSubmitting(true);
    try {
      await resetPassword(token, password);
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
        title={t("Choose a new password.", "اختر كلمة مرور جديدة.")}
        description={t("Make it something only you know.", "اختر كلمة لا يعرفها غيرك.")}
      />
      {success ? (
        <>
          <p role="status">{t("Your password has been reset.", "تم تغيير كلمة مرورك.")}</p>
          <LogInButton />
        </>
      ) : (
        <form noValidate onSubmit={submit}>
          <label className="field">
            <span>{t("New password", "كلمة المرور الجديدة")}</span>
            <input name="password" type="password" minLength={8} maxLength={72} required />
          </label>
          <label className="field">
            <span>{t("Confirm password", "تأكيد كلمة المرور")}</span>
            <input name="confirmPassword" type="password" minLength={8} maxLength={72} required />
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
          {!token || token.length !== 64 ? (
            <p className="error" role="alert">
              {t(
                "This password reset link is invalid or has expired.",
                "رابط إعادة تعيين كلمة المرور غير صالح أو منتهي الصلاحية.",
              )}
            </p>
          ) : (
            <button className="button primary full" type="submit" disabled={submitting}>
              {submitting
                ? t("Please wait...", "يرجى الانتظار...")
                : t("Reset password", "إعادة تعيين كلمة المرور")}
              <Icon name="arrow" size={16} />
            </button>
          )}
        </form>
      )}
    </AuthLayout>
  );
}
