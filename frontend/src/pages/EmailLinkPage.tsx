import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import { resendVerification, resetPassword, verifyEmail } from "../api/auth";
import { useMemora } from "../state/MemoraContext";
import AuthLayout from "../layouts/AuthLayout";
import FormHeading from "../components/FormHeading";
import Icon from "../components/Icon";

function getErrorMessage(error: unknown, t: (en: string, arabic: string) => string): string {
  if (!(error instanceof ApiError)) {
    if (error instanceof Error) return error.message;
    return t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
  }
  if (error.status === 0) return t("Cannot reach the server", "تعذر الاتصال بالخادم");
  if (error.status === 429) {
    return t("Too many attempts, try again in a minute", "محاولات كثيرة، حاول مجددًا بعد دقيقة");
  }
  return error.message;
}

function EmailLinkHeading({ title, description }: { title: string; description: string }) {
  return <FormHeading eyebrow="MEMORA" heading={title} description={description} />;
}

function LogInButton() {
  const { t, setAuth, setEmailLink } = useMemora();
  return (
    <button
      className="button primary full"
      onClick={() => {
        setEmailLink(null);
        setAuth("login");
      }}
    >
      {t("Log in", "تسجيل الدخول")}
      <Icon name="arrow" size={16} />
    </button>
  );
}

function VerifyEmailView({ token }: { token: string | null }) {
  const { t } = useMemora();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [email, setEmail] = useState("");
  const [resendState, setResendState] = useState<"idle" | "sending" | "sent">("idle");
  const [resendError, setResendError] = useState<unknown>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token || token.length !== 64) {
      setError(
        new Error(
          t(
            "This verification link is invalid or has expired.",
            "رابط التحقق غير صالح أو منتهي الصلاحية.",
          ),
        ),
      );
      setLoading(false);
      return;
    }

    void verifyEmail(token)
      .then(() => setLoading(false))
      .catch((requestError: unknown) => {
        setError(requestError);
        setLoading(false);
      });
  }, [token, t]);

  async function resend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resendState === "sending") return;
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setResendError(new Error(t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا.")));
      return;
    }
    setResendState("sending");
    setResendError(null);
    try {
      await resendVerification(email);
      setResendState("sent");
    } catch (requestError) {
      setResendError(requestError);
      setResendState("idle");
    }
  }

  return (
    <AuthLayout>
      <EmailLinkHeading
        title={t("Verify your email.", "تحقق من بريدك الإلكتروني.")}
        description={t(
          "A little confirmation, then you’re all set.",
          "تأكيد بسيط، ثم ستكون جاهزًا.",
        )}
      />
      {loading ? (
        <p role="status">{t("Verifying your email...", "جارٍ التحقق من بريدك الإلكتروني...")}</p>
      ) : error === null ? (
        <>
          <p role="status">
            {t("Email verified, you can log in", "تم التحقق من البريد، يمكنك تسجيل الدخول")}
          </p>
          <LogInButton />
        </>
      ) : (
        <>
          <p className="error" role="alert">
            {getErrorMessage(error, t)}
          </p>
          <form noValidate onSubmit={resend}>
            <label className="field">
              <span>{t("Email address", "البريد الإلكتروني")}</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>
            {resendError !== null && (
              <p className="error" role="alert">
                {getErrorMessage(resendError, t)}
              </p>
            )}
            {resendState === "sent" ? (
              <p role="status">
                {t(
                  "If the account exists, we sent an email",
                  "إذا كان الحساب موجودًا، فقد أرسلنا رسالة إلكترونية",
                )}
              </p>
            ) : (
              <button
                className="button primary full"
                type="submit"
                disabled={resendState === "sending"}
              >
                {resendState === "sending"
                  ? t("Sending...", "جارٍ الإرسال...")
                  : t("Resend verification email", "إعادة إرسال رسالة التحقق")}
              </button>
            )}
          </form>
        </>
      )}
    </AuthLayout>
  );
}

function ResetPasswordView({ token }: { token: string | null }) {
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

export default function EmailLinkPage() {
  const { emailLink } = useMemora();
  if (!emailLink) return null;
  return emailLink.type === "verify-email" ? (
    <VerifyEmailView token={emailLink.token} />
  ) : (
    <ResetPasswordView token={emailLink.token} />
  );
}
