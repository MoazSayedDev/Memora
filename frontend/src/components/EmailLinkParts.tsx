import { ApiError } from "../api/client";
import { useMemora } from "../state/MemoraContext";
import FormHeading from "./FormHeading";
import Icon from "./Icon";

export function getErrorMessage(
  error: unknown,
  t: (en: string, arabic: string) => string,
): string {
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

export function EmailLinkHeading({ title, description }: { title: string; description: string }) {
  return <FormHeading eyebrow="MEMORA" heading={title} description={description} />;
}

export function LogInButton({ label }: { label?: string }) {
  const { t, setAuth, setEmailLink } = useMemora();
  return (
    <button
      className="button primary full"
      onClick={() => {
        setEmailLink(null);
        setAuth("login");
      }}
    >
      {label ?? t("Log in", "تسجيل الدخول")}
      <Icon name="arrow" size={16} />
    </button>
  );
}
