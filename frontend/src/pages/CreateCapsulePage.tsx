import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import FormField from "../components/FormField";
import { referenceDate } from "../data/capsules";
import type { FormEvent } from "react";

export default function CreateCapsulePage() {
  const { t, setFilter, setCapsules, setModal, errors, setErrors, notifyUser, navigate } =
    useMemora();
  function createCapsule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const titleValue = String(data.get("title") || "").trim();
    const date = String(data.get("date") || "");
    const closeDate = String(data.get("closeDate") || "");
    const nextErrors: Record<string, string> = {};
    if (!titleValue) nextErrors.title = t("Give your capsule a title.", "أضف عنوانًا للكبسولة.");
    if (!date || new Date(date + "T00:00:00") <= referenceDate)
      nextErrors.date = t("Choose an opening date in the future.", "اختر تاريخ فتح في المستقبل.");
    if (closeDate && new Date(closeDate + "T00:00:00") < referenceDate)
      nextErrors.closeDate = t(
        "Choose today or a future date.",
        "اختر اليوم أو تاريخًا في المستقبل.",
      );
    else if (closeDate && closeDate >= date)
      nextErrors.closeDate = t(
        "The close date must be before the opening date.",
        "يجب أن يكون تاريخ الإغلاق قبل تاريخ الفتح.",
      );
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    setCapsules((prev) => [
      ...prev,
      {
        id: Date.now(),
        title: titleValue,
        ar: titleValue,
        description: String(data.get("description") || ""),
        descriptionAr: String(data.get("description") || ""),
        date,
        closeDate,
        status: "Collecting",
        members: ["S"],
        entries: 0,
        type: String(data.get("type")),
      },
    ]);
    setModal(null);
    setFilter("All capsules");
    navigate("capsules");
    notifyUser(t("Your capsule is ready for its first memory.", "كبسولتك جاهزة لأول ذكرى."));
  }
  return (
    <form noValidate onSubmit={createCapsule}>
      <label className="field">
        <span>{t("Capsule title", "عنوان الكبسولة")}</span>
        <input
          autoFocus
          name="title"
          placeholder={t("e.g. A year to remember", "مثلًا: عام يستحق التذكر")}
          maxLength={70}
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
          rows={3}
        />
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
          required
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
      <div className="modal-actions">
        <button type="button" className="button outline" onClick={() => setModal(null)}>
          {t("Cancel", "إلغاء")}
        </button>
        <button type="submit" className="button primary">
          {t("Create capsule", "إنشاء كبسولة")}
          <Icon name="arrow" size={15} />
        </button>
      </div>
    </form>
  );
}
