import { useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import { createCapsule } from "../api/capsules";
import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import FormField from "../components/FormField";

export default function CreateCapsulePage() {
  const { t, setFilter, setModal, errors, setErrors, notifyUser, openApiCapsule } = useMemora();
  const [submitting, setSubmitting] = useState(false);

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const titleValue = String(data.get("title") || "").trim();
    const date = String(data.get("date") || "");
    const closeDate = String(data.get("closeDate") || "");
    const description = String(data.get("description") || "").trim();
    const type = data.get("type") === "Group" ? "GROUP" : "PERSONAL";
    const nextErrors: Record<string, string> = {};
    if (!titleValue || titleValue.length > 100)
      nextErrors.title = t(
        "Use a title between 1 and 100 characters.",
        "استخدم عنوانًا من حرف إلى 100 حرف.",
      );
    if (description.length > 1000) {
      nextErrors.description = t("Use no more than 1000 characters.", "استخدم 1000 حرف على الأكثر.");
    }

    const openingDate = date ? new Date(`${date}T12:00:00`) : null;
    const closingDate = closeDate ? new Date(`${closeDate}T12:00:00`) : null;
    if (
      openingDate &&
      (!Number.isFinite(openingDate.getTime()) || openingDate.getTime() <= Date.now())
    )
      nextErrors.date = t("Choose an opening date in the future.", "اختر تاريخ فتح في المستقبل.");
    if (
      closingDate &&
      (!Number.isFinite(closingDate.getTime()) || closingDate.getTime() <= Date.now())
    )
      nextErrors.closeDate = t(
        "Choose a closing date in the future.",
        "اختر تاريخ إغلاق في المستقبل.",
      );
    else if (closeDate && !date)
      nextErrors.closeDate = t(
        "Choose an opening date when setting a closing date.",
        "اختر تاريخ فتح عند تحديد تاريخ الإغلاق.",
      );
    else if (closingDate && openingDate && closingDate.getTime() >= openingDate.getTime())
      nextErrors.closeDate = t(
        "The close date must be before the opening date.",
        "يجب أن يكون تاريخ الإغلاق قبل تاريخ الفتح.",
      );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      const capsule = await createCapsule({
        title: titleValue,
        ...(description ? { description } : {}),
        type,
        ...(openingDate ? { openAt: openingDate.toISOString() } : {}),
        ...(closingDate ? { closeAt: closingDate.toISOString() } : {}),
      });
      setErrors({});
      setFilter("All capsules");
      openApiCapsule(capsule);
      setModal(null);
      notifyUser(t("Your capsule is ready for its first memory.", "كبسولتك جاهزة لأول ذكرى."));
    } catch (error) {
      const message =
        error instanceof ApiError
          ? error.status === 429
            ? t("Too many attempts, try again in a minute", "محاولات كثيرة، حاول مجددًا بعد دقيقة")
            : error.status === 0
              ? t("Cannot reach the server", "تعذر الاتصال بالخادم")
              : error.message
          : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
      setErrors({ form: message });
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <form noValidate onSubmit={submitCreate}>
      <label className="field">
        <span>{t("Capsule title", "عنوان الكبسولة")}</span>
        <input
          autoFocus
          name="title"
          placeholder={t("e.g. A year to remember", "مثلًا: عام يستحق التذكر")}
          maxLength={100}
          aria-invalid={!!errors.title}
        />
        {errors.title && <span className="error">{errors.title}</span>}
      </label>
      <label className="field">
        <span>
          {t("A little about it", "نبذة قصيرة")}
          <span className="optional"> · {t("optional", "اختياري")}</span>
        </span>
        <textarea
          name="description"
          placeholder={t("What would you like to keep?", "ما الذي تريد الاحتفاظ به؟")}
          maxLength={1000}
          rows={3}
        />
        {errors.description && <span className="error">{errors.description}</span>}
      </label>
      <fieldset className="type-field">
        <legend>{t("Who is it for?", "لمن هذه الكبسولة؟")}</legend>
        <label>
          <input type="radio" name="type" value="Personal" defaultChecked />
          <Icon name="lock" size={18} />
          <span>
            <strong>{t("Personal", "شخصية")}</strong>
            <small>{t("A personal little space", "مساحة شخصية صغيرة")}</small>
          </span>
        </label>
        <label>
          <input type="radio" name="type" value="Group" />
          <Icon name="people" size={18} />
          <span>
            <strong>{t("Group", "جماعية")}</strong>
            <small>{t("Make memories together", "نصنع الذكريات معًا")}</small>
          </span>
        </label>
      </fieldset>
      <div className="form-columns">
        <FormField
          label={t("Opening date", "تاريخ الفتح")}
          name="date"
          type="date"
          placeholder=""
        />
        <FormField label={t("Close for entries", "إغلاق الإضافات")} name="closeDate" type="date" />
      </div>
      <p className="field-help">
        <Icon name="lock" size={14} />
        {t(
          "Closed memories stay hidden until the opening date.",
          "تبقى الذكريات المغلقة مخفية حتى تاريخ الفتح.",
        )}
      </p>
      {errors.form && (
        <p className="error" role="alert">
          {errors.form}
        </p>
      )}
      <div className="modal-actions">
        <button type="button" className="button outline" onClick={() => setModal(null)}>
          {t("Cancel", "إلغاء")}
        </button>
        <button type="submit" className="button primary" disabled={submitting}>
          {submitting
            ? t("Please wait...", "يرجى الانتظار...")
            : t("Create capsule", "إنشاء كبسولة")}
          <Icon name="arrow" size={15} />
        </button>
      </div>
    </form>
  );
}
