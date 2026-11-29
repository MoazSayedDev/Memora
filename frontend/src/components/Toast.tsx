import { useMemora } from "../state/MemoraContext";
import Icon from "./Icon";

export default function Toast() {
  const { t, toast, setToast } = useMemora();
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <Icon name="check" size={18} />
      {toast}
      <button
        className="icon-button"
        aria-label={t("Dismiss", "إخفاء")}
        onClick={() => setToast("")}
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}
