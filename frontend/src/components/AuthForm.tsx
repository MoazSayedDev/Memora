import { useState } from "react";
import { ApiError } from "../api/client";
import { forgotPassword, login, register, resendVerification } from "../api/auth";
import { useMemora } from "../state/MemoraContext";
import Icon from "./Icon";
import FormField from "./FormField";

export default function AuthForm({ mode: auth }: { mode: "login" | "register" }) {
  const { t, setAuth, setErrors, errors, setUser, notifyUser, navigate } = useMemora();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSubmitting, setForgotSubmitting] = useState(false);
  const [forgotMessage, setForgotMessage] = useState("");
  const [forgotError, setForgotError] = useState("");

  const apiErrorMessage = (error: unknown) => {
    if (!(error instanceof ApiError)) {
      return t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
    }
    if (error.status === 401) {
      if (error.message.toLowerCase().includes("not verified")) {
        setVerificationRequired(true);
        return t("Your email is not verified yet.", "لم يتم التحقق من بريدك الإلكتروني بعد.");
      }
      return t("Invalid email or password", "البريد الإلكتروني أو كلمة المرور غير صحيحة");
    }
    if (error.status === 409) {
      return t("Username or email already exists", "اسم المستخدم أو البريد الإلكتروني موجود بالفعل");
    }
    if (error.status === 429) {
      return t("Too many attempts, try again in a minute", "محاولات كثيرة، حاول مجددًا بعد دقيقة");
    }
    if (error.status === 0) {
      return t("Cannot reach the server", "تعذر الاتصال بالخادم");
    }
    return t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
  };

  return (
    <>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (isSubmitting) return;
          const fd = new FormData(e.currentTarget);
          const next: Record<string, string> = {};
          const username = String(fd.get("username") ?? "");
          const email = String(fd.get("email") ?? "");
          const password = String(fd.get("password") ?? "");
          if (
            auth === "register" &&
            (username.length < 3 || username.length > 30 || !/^[a-zA-Z0-9_]+$/.test(username))
          ) {
            next.username = t(
              "Use 3–30 letters, numbers, or underscores.",
              "استخدم من 3 إلى 30 حرفًا أو رقمًا أو شرطة سفلية.",
            );
          }
          if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
            next.email = t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا.");
          if (!password) {
            next.password = t("Enter your password.", "أدخل كلمة المرور.");
          } else if (password.length > 72) {
            next.password = t("Use no more than 72 characters.", "استخدم 72 حرفًا على الأكثر.");
          } else if (auth === "register" && password.length < 8) {
            next.password = t("Use at least 8 characters.", "استخدم 8 أحرف على الأقل.");
          }
          setErrors(next);
          setVerificationRequired(false);
          setSubmittedEmail(email);
          if (Object.keys(next).length) return;

          setIsSubmitting(true);
          try {
            if (auth === "register") {
              await register({ username, email, password });
              setErrors({});
              setAuth("login");
              notifyUser(
                t(
                  "Account created. Check your email for a verification link, then log in.",
                  "تم إنشاء الحساب. تحقق من بريدك الإلكتروني لفتح رابط التحقق، ثم سجّل الدخول.",
                ),
              );
            } else {
              const user = await login({ email, password });
              setUser(user);
              setAuth(null);
              setErrors({});
              navigate("capsules");
            }
          } catch (error) {
            setErrors({ auth: apiErrorMessage(error) });
          } finally {
            setIsSubmitting(false);
          }
        }}
      >
        {auth === "register" && (
          <FormField
            label={t("Username", "اسم المستخدم")}
            name="username"
            type="text"
            placeholder={t("Your username", "اسم المستخدم")}
            required
          />
        )}
        <FormField
          label={t("Email address", "البريد الإلكتروني")}
          name="email"
          type="email"
          placeholder="you@example.com"
          required
        />
        <FormField
          label={t("Password", "كلمة المرور")}
          name="password"
          type="password"
          placeholder={
            auth === "register"
              ? t("At least 8 characters", "8 أحرف على الأقل")
              : t("Your password", "كلمة المرور")
          }
          required
        />
        <button
          className="button primary full"
          type="submit"
          disabled={isSubmitting || isResending}
        >
          {isSubmitting
            ? t("Please wait...", "يرجى الانتظار...")
            : auth === "login"
              ? t("Log in", "تسجيل الدخول")
              : t("Create account", "إنشاء حساب")}
          <Icon name="arrow" size={16} />
        </button>
        {auth === "login" && (
          <button
            type="button"
            className="text-button forgot-password-link"
            aria-expanded={showForgotPassword}
            onClick={() => {
              setShowForgotPassword((visible) => !visible);
              setForgotMessage("");
              setForgotError("");
            }}
          >
            {t("Forgot password?", "هل نسيت كلمة المرور؟")}
          </button>
        )}
        {errors.auth && (
          <div className="error" role="alert">
            {errors.auth}
            {verificationRequired && (
              <button
                type="button"
                className="text-button"
                disabled={isResending}
                onClick={async () => {
                  setIsResending(true);
                  try {
                    await resendVerification(submittedEmail);
                    setErrors({});
                    setVerificationRequired(false);
                    notifyUser(
                      t(
                        "If the account exists, a verification email has been sent.",
                        "إذا كان الحساب موجودًا، فقد أُرسلت رسالة تحقق إلى بريدك.",
                      ),
                    );
                  } catch (error) {
                    setErrors({ auth: apiErrorMessage(error) });
                  } finally {
                    setIsResending(false);
                  }
                }}
              >
                {isResending
                  ? t("Sending...", "جارٍ الإرسال...")
                  : t("Resend verification email", "إعادة إرسال رسالة التحقق")}
              </button>
            )}
          </div>
        )}
      </form>
      {auth === "login" && showForgotPassword && (
        <form
          noValidate
          className="forgot-password-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (forgotSubmitting) return;
            if (forgotEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail)) {
              setForgotError(t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا."));
              setForgotMessage("");
              return;
            }
            setForgotSubmitting(true);
            setForgotError("");
            setForgotMessage("");
            try {
              await forgotPassword(forgotEmail);
              setForgotMessage(
                t(
                  "If the account exists, we sent an email",
                  "إذا كان الحساب موجودًا، فقد أرسلنا رسالة إلكترونية",
                ),
              );
            } catch (error) {
              if (error instanceof ApiError && error.status === 429) {
                setForgotError(
                  t(
                    "Too many attempts, try again in a minute",
                    "محاولات كثيرة، حاول مجددًا بعد دقيقة",
                  ),
                );
              } else if (error instanceof ApiError && error.status === 0) {
                setForgotError(t("Cannot reach the server", "تعذر الاتصال بالخادم"));
              } else {
                setForgotError(
                  error instanceof ApiError
                    ? error.message
                    : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى."),
                );
              }
            } finally {
              setForgotSubmitting(false);
            }
          }}
        >
          <label className="field">
            <span>{t("Email address", "البريد الإلكتروني")}</span>
            <input
              type="email"
              value={forgotEmail}
              onChange={(event) => setForgotEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>
          <button className="button outline full" type="submit" disabled={forgotSubmitting}>
            {forgotSubmitting
              ? t("Please wait...", "يرجى الانتظار...")
              : t("Send reset link", "إرسال رابط التعيين")}
          </button>
          {forgotMessage && <p role="status">{forgotMessage}</p>}
          {forgotError && (
            <p className="error" role="alert">
              {forgotError}
            </p>
          )}
        </form>
      )}
      <p className="auth-switch">
        {auth === "login"
          ? t("New to Memora?", "جديد في ميمورا؟")
          : t("Already have an account?", "لديك حساب؟")}{" "}
        <button
          onClick={() => {
            setAuth(auth === "login" ? "register" : "login");
            setErrors({});
          }}
        >
          {auth === "login" ? t("Create an account", "إنشاء حساب") : t("Log in", "تسجيل الدخول")}
        </button>
      </p>
    </>
  );
}
