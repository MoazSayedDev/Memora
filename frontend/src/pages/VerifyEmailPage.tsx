import { useEffect, useRef, useState, type FormEvent } from "react";
import { resendVerification, verifyEmail } from "../api/auth";
import { useMemora } from "../state/MemoraContext";
import AuthLayout from "../layouts/AuthLayout";
import { EmailLinkHeading, getErrorMessage, LogInButton } from "../components/EmailLinkParts";

export default function VerifyEmailPage({ token }: { token: string | null }) {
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
