import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import {
  cancelCapsule,
  closeCapsule,
  deleteCapsule,
  getCapsule,
  updateCapsuleSchedule,
} from "../api/capsules";
import { useMemora } from "../state/MemoraContext";
import Icon from "./Icon";
import FormField from "./FormField";
import CreateCapsulePage from "../pages/CreateCapsulePage";
import { referenceDate } from "../data/capsules";

function getActionErrorMessage(error: unknown, t: (en: string, arabic: string) => string): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error
      ? error.message
      : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
  }
  if (error.status === 0) return t("Cannot reach the server", "تعذر الاتصال بالخادم");
  if (error.status === 403)
    return t("Only the capsule owner can do this.", "يمكن لمالك الكبسولة فقط تنفيذ ذلك.");
  if (error.status === 404) return t("Capsule not found.", "لم يتم العثور على الكبسولة.");
  if (error.status === 429) {
    return t("Too many attempts, try again in a minute", "محاولات كثيرة، حاول مجددًا بعد دقيقة");
  }
  return error.message;
}

export default function CapsuleDialogs() {
  const {
    t,
    setCapsules,
    setSelected,
    modal,
    setModal,
    setErrors,
    sentInvites,
    setSentInvites,
    email,
    capsule,
    notifyUser,
    updateApiCapsule,
  } = useMemora();
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function runLifecycleAction(action: "close" | "cancel" | "delete") {
    if (!capsule || capsule.isOwner === false || submitting) return;
    setSubmitting(true);
    setActionError(null);
    try {
      if (action === "close") await closeCapsule(capsule.id);
      if (action === "cancel") await cancelCapsule(capsule.id);
      if (action === "delete") {
        await deleteCapsule(capsule.id);
        setCapsules((previous) => previous.filter((item) => item.id !== capsule.id));
        setSelected(null);
        setModal(null);
        notifyUser(t("Capsule deleted.", "تم حذف الكبسولة."));
        return;
      }

      const refreshed = await getCapsule(capsule.id);
      updateApiCapsule(refreshed);
      setModal(null);
      notifyUser(
        action === "close"
          ? t("Safely closed. See you on opening day.", "أُغلقت بأمان. نراك في يوم الفتح.")
          : t("Capsule cancelled.", "تم إلغاء الكبسولة."),
      );
    } catch (error) {
      setActionError(getActionErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitSchedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!capsule || capsule.isOwner === false || submitting) return;
    const value = String(new FormData(event.currentTarget).get("date"));
    if (!value || new Date(`${value}T00:00:00`) <= referenceDate) {
      setErrors({ date: t("Choose a date in the future.", "اختر تاريخًا في المستقبل.") });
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

    setErrors({});
    setSubmitting(true);
    setActionError(null);
    try {
      await updateCapsuleSchedule(capsule.id, {
        openAt: new Date(`${value}T12:00:00`).toISOString(),
      });
      const refreshed = await getCapsule(capsule.id);
      updateApiCapsule(refreshed);
      setModal(null);
      notifyUser(t("Something wonderful is on the calendar.", "موعد جميل ينتظرك."));
    } catch (error) {
      setActionError(getActionErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  useEffect(() => {
    setActionError(null);
  }, [modal]);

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
        if (!submitting && e.target === e.currentTarget) setModal(null);
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !submitting) setModal(null);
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
          disabled={submitting}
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
                    : modal === "cancel" || modal === "delete"
                      ? "close"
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
                : modal === "close"
                  ? t("Ready to tuck it away?", "هل أنت مستعد لإغلاقها؟")
                  : modal === "cancel"
                    ? t("Cancel this capsule?", "هل تريد إلغاء هذه الكبسولة؟")
                    : modal === "delete"
                      ? t("Delete this capsule?", "هل تريد حذف هذه الكبسولة؟")
                      : ""}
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
                : modal === "close"
                  ? t(
                      "Memories will be hidden and no one can add more until opening day.",
                      "ستُخفى الذكريات ولن يستطيع أحد إضافة المزيد حتى يوم الفتح.",
                    )
                  : modal === "cancel"
                    ? t(
                        "This capsule will be cancelled and can no longer collect memories.",
                        "سيتم إلغاء هذه الكبسولة ولن تتمكن من جمع الذكريات بعد الآن.",
                      )
                    : modal === "delete"
                      ? t(
                          "This permanently deletes the capsule if it contains no memories.",
                          "سيؤدي هذا إلى حذف الكبسولة نهائيًا إذا لم تحتوِ على ذكريات.",
                        )
                      : ""}
        </p>
        {actionError && (
          <p className="error" role="alert">
            {actionError}
          </p>
        )}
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
          <form noValidate onSubmit={submitSchedule}>
            <FormField
              label={t("Opening date", "تاريخ الفتح")}
              name="date"
              type="date"
              placeholder=""
              required
              defaultValue={capsule.openAt ?? undefined}
            />
            <div className="modal-actions">
              <button
                type="button"
                className="button outline"
                disabled={submitting}
                onClick={() => setModal(null)}
              >
                {t("Cancel", "إلغاء")}
              </button>
              <button className="button primary" type="submit" disabled={submitting}>
                {submitting ? t("Saving...", "جارٍ الحفظ...") : t("Save date", "حفظ الموعد")}
              </button>
            </div>
          </form>
        )}
        {modal === "close" && (
          <div className="modal-actions">
            <button
              className="button outline"
              autoFocus
              disabled={submitting}
              onClick={() => setModal(null)}
            >
              {t("Keep collecting", "متابعة الجمع")}
            </button>
            <button
              className="button primary"
              disabled={submitting}
              onClick={() => void runLifecycleAction("close")}
            >
              <Icon name="lock" size={15} />
              {submitting
                ? t("Please wait...", "يرجى الانتظار...")
                : t("Close capsule", "إغلاق الكبسولة")}
            </button>
          </div>
        )}
        {(modal === "cancel" || modal === "delete") && (
          <div className="modal-actions">
            <button
              className="button outline"
              autoFocus
              disabled={submitting}
              onClick={() => setModal(null)}
            >
              {t("Keep capsule", "الاحتفاظ بالكبسولة")}
            </button>
            <button
              className="button primary"
              disabled={submitting}
              onClick={() => void runLifecycleAction(modal)}
            >
              {submitting
                ? t("Please wait...", "يرجى الانتظار...")
                : modal === "cancel"
                  ? t("Cancel capsule", "إلغاء الكبسولة")
                  : t("Delete capsule", "حذف الكبسولة")}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
