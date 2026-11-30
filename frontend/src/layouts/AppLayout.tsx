import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import type { ReactNode } from "react";

export default function AppLayout({ children }: { children: ReactNode }) {
  const { setLang, ar, t, page, invites, user, capsule, navigate, title } = useMemora();
  const username = user?.username ?? user?.name ?? "";

  return (
    <>
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("capsules");
          }}
        >
          <Icon name="box" size={30} />
          memora<span className="brand-period">.</span>
        </a>
        <div className="workspace-label">{t("YOUR LITTLE CORNER", "مساحتك الخاصة")}</div>
        <nav aria-label={t("Main navigation", "التنقل الرئيسي")}>
          <button
            className={`nav-item ${page === "capsules" ? "active" : ""}`}
            onClick={() => navigate("capsules")}
          >
            <Icon name="grid" />
            <span>{t("My capsules", "كبسولاتي")}</span>
          </button>
          <button
            className={`nav-item ${page === "invitations" ? "active" : ""}`}
            onClick={() => navigate("invitations")}
          >
            <Icon name="mail" />
            <span>{t("Invitations", "الدعوات")}</span>
            {invites.length > 0 && <span className="nav-count">{invites.length}</span>}
          </button>
          <div className="nav-divider" />
          <button
            className={`nav-item ${page === "settings" ? "active" : ""}`}
            onClick={() => navigate("settings")}
          >
            <Icon name="settings" />
            <span>{t("Settings", "الإعدادات")}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <Icon name="box" size={22} />
            <p>
              {t("A little now.", "قليل من الحاضر.")}
              <br />
              {t("A lot to look back on.", "الكثير لنتذكره لاحقًا.")}
            </p>
          </div>
          <button className="profile-button" onClick={() => navigate("settings")}>
            <span className="profile-avatar">{username.charAt(0)}</span>
            <span className="profile-copy">
              <strong>{username}</strong>
              <span>{user?.email}</span>
            </span>
            <Icon name="chevron" size={15} />
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <span> {t("My space", "مساحتي")}</span>
            <span className="crumb-slash">/</span>
            <span>
              {page === "capsules"
                ? capsule
                  ? title(capsule)
                  : t("My capsules", "كبسولاتي")
                : page === "invitations"
                  ? t("Invitations", "الدعوات")
                  : t("Settings", "الإعدادات")}
            </span>
          </div>
          <div className="topbar-right">
            <span className="quiet-date">
              {t("A little present for the future", "هدية صغيرة للمستقبل")}
            </span>
            <button className="language" onClick={() => setLang(ar ? "en" : "ar")}>
              <Icon name="globe" size={16} />
              {ar ? "English" : "العربية"}
            </button>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </>
  );
}
