import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { setLang, ar, t } = useMemora();

  return (
    <div className="auth-page">
      <a href="#" className="brand" onClick={(e) => e.preventDefault()}>
        <Icon name="box" size={30} />
        memora<span className="brand-period">.</span>
      </a>
      <button className="language auth-language" onClick={() => setLang(ar ? "en" : "ar")}>
        <Icon name="globe" size={16} />
        {ar ? "English" : "العربية"}
      </button>
      <div className="auth-card">
        <div className="icon-tile">
          <Icon name="box" size={26} />
        </div>
        {children}
      </div>
      <p className="auth-footer">
        {t("Made for memories. Not for the moment.", "للذكريات التي تبقى، لا للحظة العابرة.")}
      </p>
    </div>
  );
}
