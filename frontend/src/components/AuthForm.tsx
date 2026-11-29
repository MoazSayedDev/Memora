import { useMemora } from "../state/MemoraContext";
import Icon from "./Icon";
import FormField from "./FormField";

export default function AuthForm({ mode: auth }: { mode: "login" | "register" }) {
  const { t, setAuth, setErrors, setName, setEmail, notifyUser, navigate } = useMemora();

  return (
    <>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const next: Record<string, string> = {};
          if (auth === "register" && !String(fd.get("name")).trim())
            next.name = t("Please enter your name.", "أدخل اسمك.");
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fd.get("email"))))
            next.email = t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا.");
          if (String(fd.get("password")).length < 8)
            next.password = t("Use at least 8 characters.", "استخدم 8 أحرف على الأقل.");
          setErrors(next);
          if (!Object.keys(next).length) {
            if (auth === "register") setName(String(fd.get("name")));
            setEmail(String(fd.get("email")));
            setAuth(null);
            navigate("capsules");
            notifyUser(t("Welcome to your Memora demo.", "مرحبًا بك في تجربة ميمورا."));
          }
        }}
      >
        {auth === "register" && (
          <FormField
            label={t("Your name", "الاسم")}
            name="name"
            type="text"
            placeholder={t("Full name", "الاسم الكامل")}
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
          placeholder={t("At least 8 characters", "8 أحرف على الأقل")}
          required
        />
        <button className="button primary full" type="submit">
          {auth === "login" ? t("Log in", "تسجيل الدخول") : t("Create account", "إنشاء حساب")}
          <Icon name="arrow" size={16} />
        </button>
      </form>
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
      <p className="demo-note">
        {t("An interactive preview. No account is created.", "معاينة تفاعلية. لن يُنشأ حساب حقيقي.")}
      </p>
    </>
  );
}
