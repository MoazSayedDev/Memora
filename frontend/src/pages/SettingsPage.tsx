import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import FormField from "../components/FormField";

export default function SettingsPage() {
  const {
    lang,
    setLang,
    t,
    setAuth,
    setErrors,
    name,
    setName,
    email,
    setEmail,
    notify,
    setNotify,
    notifyUser,
  } = useMemora();

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t("MAKE YOURSELF AT HOME", "اجعلها مساحتك")}</div>
          <h1>
            {t("Settings", "الإعدادات")}
            <span className="heading-period">.</span>
          </h1>
          <p>
            {t(
              "Your profile, your preferences, your little space.",
              "ملفك وتفضيلاتك ومساحتك الصغيرة.",
            )}
          </p>
        </div>
      </div>
      <div className="settings-layout">
        <div className="settings-label">
          <h2>{t("Personal profile", "الملف الشخصي")}</h2>
          <p>
            {t(
              "How you appear to the people you share memories with.",
              "كيف تظهر للأشخاص الذين يشاركونك الذكريات.",
            )}
          </p>
        </div>
        <form
          noValidate
          className="panel settings-form"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            if (!String(fd.get("name")).trim()) {
              setErrors({ name: t("Please enter your name.", "أدخل اسمك.") });
              return;
            }
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(fd.get("email")))) {
              setErrors({
                email: t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا."),
              });
              return;
            }
            setName(String(fd.get("name")).trim());
            setEmail(String(fd.get("email")));
            setErrors({});
            notifyUser(
              t("Your profile is updated for this preview.", "تم تحديث ملفك لهذه المعاينة."),
            );
          }}
        >
          <div className="settings-avatar profile-avatar">{name.charAt(0)}</div>
          <FormField
            label={t("Full name", "الاسم الكامل")}
            name="name"
            type="text"
            placeholder=""
            required
            defaultValue={name}
          />
          <FormField
            label={t("Email address", "البريد الإلكتروني")}
            name="email"
            type="email"
            placeholder=""
            required
            defaultValue={email}
          />
          <div className="form-end">
            <button className="button primary" type="submit">
              {t("Save changes", "حفظ التغييرات")}
            </button>
          </div>
        </form>
        <div className="settings-label">
          <h2>{t("The little details", "التفاصيل الصغيرة")}</h2>
          <p>
            {t("A few things to make Memora feel like you.", "أشياء صغيرة تجعل ميمورا أقرب إليك.")}
          </p>
        </div>
        <div className="panel preferences">
          <div className="preference-row">
            <div>
              <strong>{t("Opening-day reminders", "تذكيرات يوم الفتح")}</strong>
              <p>
                {t(
                  "A gentle nudge when it’s time to look back.",
                  "تذكير لطيف عندما يحين وقت استعادة الذكريات.",
                )}
              </p>
            </div>
            <button
              className={`toggle ${notify ? "on" : ""}`}
              role="switch"
              aria-checked={notify}
              aria-label={t("Opening-day reminders", "تذكيرات يوم الفتح")}
              onClick={() => setNotify(!notify)}
            >
              <span />
            </button>
          </div>
          <div className="preference-row">
            <div>
              <strong>{t("Language", "اللغة")}</strong>
              <p>{t("A space that speaks your language.", "مساحة تتحدث لغتك.")}</p>
            </div>
            <select
              aria-label={t("Language", "اللغة")}
              value={lang}
              onChange={(e) => setLang(e.target.value as "en" | "ar")}
            >
              <option value="en">English</option>
              <option value="ar">العربية</option>
            </select>
          </div>
          <p className="demo-note">
            {t(
              "Preferences apply to this preview only. No reminder emails are sent.",
              "التفضيلات لهذه المعاينة فقط. لا تُرسل رسائل تذكير.",
            )}
          </p>
        </div>
        <div />
        <div>
          <button
            className="text-button"
            onClick={() => {
              setAuth("login");
              setErrors({});
            }}
          >
            <Icon name="logout" size={17} />
            {t("Log out", "تسجيل الخروج")}
          </button>
        </div>
      </div>
    </>
  );
}
