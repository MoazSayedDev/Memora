import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import FormField from "../components/FormField";
import { logout } from "../api/auth";

export default function SettingsPage() {
  const {
    lang,
    setLang,
    t,
    setAuth,
    setErrors,
    user,
    setUser,
    notify,
    setNotify,
    notifyUser,
  } = useMemora();
  const username = user?.username ?? user?.name ?? "";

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
        <div className="panel settings-form">
          <div className="settings-avatar profile-avatar">{username.charAt(0)}</div>
          <FormField
            label={t("Username", "اسم المستخدم")}
            name="username"
            type="text"
            placeholder=""
            required
            defaultValue={username}
            readOnly
          />
          <FormField
            label={t("Email address", "البريد الإلكتروني")}
            name="email"
            type="email"
            placeholder=""
            required
            defaultValue={user?.email ?? ""}
            readOnly
          />
        </div>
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
            onClick={async () => {
              try {
                await logout();
              } catch {
                notifyUser(t("Unable to log out. Please try again.", "تعذر تسجيل الخروج. حاول مرة أخرى."));
              } finally {
                setUser(null);
                setAuth("login");
                setErrors({});
              }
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
