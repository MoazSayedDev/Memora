import { useMemora } from "../state/MemoraContext";
import Icon from "./Icon";
import FormField from "./FormField";
import CreateCapsulePage from "../pages/CreateCapsulePage";
import { referenceDate } from "../data/capsules";
import { useEffect } from "react";

export default function CapsuleDialogs() {
  const {
    t,
    setCapsules,
    selected,
    modal,
    setModal,
    setErrors,
    sentInvites,
    setSentInvites,
    email,
    capsule,
    notifyUser,
  } = useMemora();
  useEffect(() => {
    if (!modal) return;
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const dialog = document.querySelector("[role=dialog]");
      const target = dialog?.querySelector<HTMLElement>("input, [autofocus], button");
      target?.focus();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      previous?.focus();
    };
  }, [modal]);
  if (!modal) return null;
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) setModal(null);
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onKeyDown={(e) => {
          if (e.key === "Escape") setModal(null);
          if (e.key === "Tab") {
            const items = e.currentTarget.querySelectorAll<HTMLElement>(
              "button, input, textarea, select",
            );
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) {
              e.preventDefault();
              last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
              e.preventDefault();
              first.focus();
            }
          }
        }}
      >
        <button
          className="icon-button modal-close"
          aria-label={t("Close dialog", "إغلاق")}
          onClick={() => setModal(null)}
        >
          <Icon name="close" />
        </button>
        <div className="icon-tile">
          <Icon
            name={
              modal === "invite"
                ? "mail"
                : modal === "schedule"
                  ? "calendar"
                  : modal === "close"
                    ? "lock"
                    : "box"
            }
            size={24}
          />
        </div>
        <h1 id="modal-title">
          {modal === "create"
            ? t("A new place for memories.", "مكان جديد للذكريات.")
            : modal === "invite"
              ? t("Make room for someone.", "اترك مساحة لشخص آخر.")
              : modal === "schedule"
                ? t("Something to look forward to.", "شيء نتطلع إليه.")
                : t("Ready to tuck it away?", "هل أنت مستعد لإغلاقها؟")}
        </h1>
        <p className="modal-description">
          {modal === "create"
            ? t(
                "Start with a name. Fill it with life. Open it when the time is right.",
                "ابدأ باسم. املأها بالحياة. وافتحها حين يحين الوقت.",
              )
            : modal === "invite"
              ? t(
                  "Invite someone to add their own little pieces of the story.",
                  "ادعُ شخصًا ليضيف تفاصيله الصغيرة إلى الحكاية.",
                )
              : modal === "schedule"
                ? t(
                    "Choose when your memories will be ready to rediscover.",
                    "اختر موعد اكتشاف ذكرياتك من جديد.",
                  )
                : t(
                    "Memories will be hidden and no one can add more until opening day. This can’t be undone in this preview.",
                    "ستُخفى الذكريات ولن يستطيع أحد إضافة المزيد حتى يوم الفتح. لا يمكن التراجع عن ذلك في هذه المعاينة.",
                  )}
        </p>
        {modal === "create" && <CreateCapsulePage />}
        {modal === "invite" && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (!capsule || capsule.isOwner === false) return;
              const value = String(new FormData(e.currentTarget).get("inviteEmail") || "")
                .trim()
                .toLowerCase();
              if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                setErrors({
                  inviteEmail: t("Enter a valid email address.", "أدخل بريدًا إلكترونيًا صحيحًا."),
                });
                return;
              }
              if (
                value === email.trim().toLowerCase() ||
                (sentInvites[capsule.id] || []).includes(value)
              ) {
                setErrors({
                  inviteEmail: t(
                    "This person is already a member or has an invitation.",
                    "هذا الشخص عضو بالفعل أو لديه دعوة.",
                  ),
                });
                return;
              }
              setSentInvites((prev) => ({
                ...prev,
                [capsule.id]: [...(prev[capsule.id] || []), value],
              }));
              setModal(null);
              notifyUser(
                t(
                  "Demo invitation added. No email has been sent.",
                  "أُضيفت دعوة تجريبية. لم يُرسل بريد إلكتروني.",
                ),
              );
            }}
          >
            <FormField
              label={t("Email address", "البريد الإلكتروني")}
              name="inviteEmail"
              type="email"
              placeholder="someone@example.com"
              required
            />
            <div className="modal-actions">
              <button type="button" className="button outline" onClick={() => setModal(null)}>
                {t("Cancel", "إلغاء")}
              </button>
              <button className="button primary" type="submit">
                {t("Add invitation", "إضافة دعوة")}
                <Icon name="arrow" size={15} />
              </button>
            </div>
          </form>
        )}
        {modal === "schedule" && capsule && (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(new FormData(e.currentTarget).get("date"));
              if (capsule.isOwner === false) return;
              if (!value || new Date(value + "T00:00:00") <= referenceDate) {
                setErrors({
                  date: t("Choose a date in the future.", "اختر تاريخًا في المستقبل."),
                });
                return;
              }
              if (capsule.closeAt && value <= capsule.closeAt) {
                setErrors({
                  date: t(
                    "Opening day must be after entries close.",
                    "يجب أن يكون يوم الفتح بعد إغلاق الإضافات.",
                  ),
                });
                return;
              }
              setCapsules((prev) =>
                prev.map((c) =>
                  c.id === capsule.id ? { ...c, openAt: value, hasLocalMetadataChanges: true } : c,
                ),
              );
              setModal(null);
              notifyUser(t("Something wonderful is on the calendar.", "موعد جميل ينتظرك."));
            }}
          >
            <FormField
              label={t("Opening date", "تاريخ الفتح")}
              name="date"
              type="date"
              placeholder=""
              required
              defaultValue={capsule.openAt ?? undefined}
            />
            <div className="modal-actions">
              <button type="button" className="button outline" onClick={() => setModal(null)}>
                {t("Cancel", "إلغاء")}
              </button>
              <button className="button primary" type="submit">
                {t("Save date", "حفظ الموعد")}
              </button>
            </div>
          </form>
        )}
        {modal === "close" && (
          <div className="modal-actions">
            <button className="button outline" autoFocus onClick={() => setModal(null)}>
              {t("Keep collecting", "متابعة الجمع")}
            </button>
            <button
              className="button primary"
              onClick={() => {
                setCapsules((prev) =>
                  prev.map((c) =>
                    c.id === selected
                      ? { ...c, status: "Closed", hasLocalMetadataChanges: true }
                      : c,
                  ),
                );
                setModal(null);
                notifyUser(
                  t("Safely closed. See you on opening day.", "أُغلقت بأمان. نراك في يوم الفتح."),
                );
              }}
            >
              <Icon name="lock" size={15} />
              {t("Close capsule", "إغلاق الكبسولة")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
