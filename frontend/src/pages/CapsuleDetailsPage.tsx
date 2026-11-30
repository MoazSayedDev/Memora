import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import CapsuleBadge from "../components/CapsuleBadge";

export default function CapsuleDetailsPage() {
  const {
    ar,
    t,
    setCapsules,
    setSelected,
    errors,
    setErrors,
    entryText,
    setEntryText,
    attachments,
    setAttachments,
    entries,
    setEntries,
    sentInvites,
    name,
    uploadRef,
    capsule,
    notifyUser,
    openModal,
    dateText,
    days,
    title,
  } = useMemora();
  if (!capsule) return null;
  return (
    <>
      <button className="back-link" onClick={() => setSelected(null)}>
        <Icon name="arrow" size={16} />
        {t("All capsules", "كل الكبسولات")}
      </button>
      <div className="page-heading detail-heading">
        <div>
          <div className="detail-badge">
            <CapsuleBadge capsule={capsule} />
            <span className="secondary">
              {capsule.type === "Personal"
                ? t("Personal capsule", "كبسولة شخصية")
                : t("Group capsule", "كبسولة جماعية")}
            </span>
          </div>
          <h1>{title(capsule)}</h1>
          <p>{capsule.description}</p>
        </div>
        {capsule.status === "Collecting" && (
          <button
            className="button primary"
            onClick={() => document.getElementById("entry-text")?.focus()}
          >
            <Icon name="plus" size={17} />
            {t("Add a memory", "أضف ذكرى")}
          </button>
        )}
      </div>
      <div className="detail-layout">
        <section className="timeline-area">
          {capsule.status === "Closed" ? (
            <div className="locked-state panel">
              <div className="icon-tile">
                <Icon name="lock" size={28} />
              </div>
              <h2>{t("A little patience. A lovely surprise.", "قليل من الصبر، ومفاجأة جميلة.")}</h2>
              <p>
                {t(
                  "Your memories are safely tucked away. Come back on opening day to see what’s inside.",
                  "ذكرياتك محفوظة بأمان. عُد في يوم الفتح لتكتشف ما بداخلها.",
                )}
              </p>
              {capsule.openAt ? (
                <>
                  <span className={days(capsule.openAt) <= 30 ? "soon" : ""}>
                    {t(
                      `Opens in ${days(capsule.openAt)} days`,
                      `تُفتح خلال ${days(capsule.openAt)} يومًا`,
                    )}
                  </span>
                  <div className="secondary">{dateText(capsule.openAt)}</div>
                </>
              ) : (
                <span>{t("No opening date set", "لم يُحدد تاريخ للفتح")}</span>
              )}
            </div>
          ) : (
            <>
              {capsule.status === "Collecting" && (
                <form
                  noValidate
                  className="panel entry-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!entryText.trim() && !attachments.length) {
                      setErrors({
                        entry: t("Add a few words or an attachment.", "أضف كلمات أو ملفًا."),
                      });
                      return;
                    }
                    setEntries((prev) => ({
                      ...prev,
                      [capsule.id]: [
                        {
                          text: entryText,
                          files: attachments,
                          date: new Date().toISOString(),
                        },
                        ...(prev[capsule.id] || []),
                      ],
                    }));
                    setCapsules((prev) =>
                      prev.map((c) => (c.id === capsule.id ? { ...c, entries: c.entries + 1 } : c)),
                    );
                    setEntryText("");
                    setAttachments([]);
                    setErrors({});
                    notifyUser(t("A little memory, safely kept.", "ذكرى صغيرة، محفوظة بأمان."));
                  }}
                >
                  <label htmlFor="entry-text" className="section-label">
                    {t("Something to remember", "شيء يستحق التذكر")}
                  </label>
                  <textarea
                    id="entry-text"
                    value={entryText}
                    onChange={(e) => setEntryText(e.target.value)}
                    placeholder={t(
                      "A thought, a moment, a note to your future self…",
                      "فكرة، لحظة، رسالة إلى نفسك في المستقبل…",
                    )}
                    rows={4}
                  />
                  {errors.entry && <p className="error">{errors.entry}</p>}
                  {attachments.map((f, i) => (
                    <div className="file-chip" key={i}>
                      <Icon name="file" size={15} />
                      <span>{f}</span>
                      <button
                        type="button"
                        aria-label={t("Remove attachment", "إزالة الملف")}
                        onClick={() => setAttachments((prev) => prev.filter((_, n) => n !== i))}
                      >
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  ))}
                  <div className="entry-actions">
                    <input
                      ref={uploadRef}
                      type="file"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        setAttachments((prev) => [
                          ...prev,
                          ...Array.from(e.target.files || []).map((f) => f.name),
                        ]);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      className="text-button"
                      onClick={() => uploadRef.current?.click()}
                    >
                      <Icon name="attach" size={17} />
                      {t("Add photos or files", "أضف صورًا أو ملفات")}
                    </button>
                    <button className="button outline" type="submit">
                      {t("Keep this memory", "احفظ هذه الذكرى")}
                      <Icon name="arrow" size={15} />
                    </button>
                  </div>
                  <p className="demo-note">
                    {t(
                      "Preview only. Memories and attachments are not saved after refresh.",
                      "معاينة فقط. لا تُحفظ الذكريات والمرفقات بعد تحديث الصفحة.",
                    )}
                  </p>
                </form>
              )}
              <div className="section-heading">
                <h2>{t("The memories inside", "الذكريات بالداخل")}</h2>
                <span className="secondary">
                  {capsule.entries} {t("memories", "ذكرى")}
                </span>
              </div>
              {(entries[capsule.id] || []).map((entry, i) => (
                <article className="panel memory-entry" key={i}>
                  <div className="memory-author">
                    <span className="profile-avatar small">{name.charAt(0)}</span>
                    <strong>{name}</strong>
                    <span>{t("Just now", "الآن")}</span>
                  </div>
                  <p>{entry.text}</p>
                  {entry.files.map((file, index) => (
                    <div className="file-chip" key={index}>
                      <Icon name="file" size={16} />
                      {file}
                    </div>
                  ))}
                </article>
              ))}
              {Number(capsule.id) <= 6 && (
                <article className="panel memory-entry">
                  <div className="memory-author">
                    <span className="profile-avatar small">S</span>
                    <strong>{t("Sarah Mitchell", "سارة ميتشل")}</strong>
                    <span>{t("May 28", "28 مايو")}</span>
                  </div>
                  <p>
                    {t(
                      "I hope we remember how this felt. No big plans, just the people we love and an entire afternoon ahead of us.",
                      "أتمنى أن نتذكر هذا الشعور. لا خطط كبيرة، فقط من نحبهم وأمامنا ظهيرة كاملة.",
                    )}
                  </p>
                  <div className="memory-tag">
                    <Icon name="heart" size={14} />
                    {t("The little things", "التفاصيل الصغيرة")}
                  </div>
                </article>
              )}
              <div className="timeline-end">
                <span />
                {t("Every memory starts with a moment.", "كل ذكرى تبدأ بلحظة.")}
                <span />
              </div>
            </>
          )}
        </section>
        <aside className="detail-aside">
          <div className="panel">
            <h2>{t("A date to look forward to", "موعد ننتظره")}</h2>
            <div className="schedule-date">
              <Icon name="calendar" size={20} />
              <div>
                <span>{t("Opening day", "يوم الفتح")}</span>
                <strong>
                  {capsule.openAt ? dateText(capsule.openAt) : t("Not scheduled", "لم يُحدد موعد")}
                </strong>
              </div>
            </div>
            {capsule.closeAt && (
              <p className="secondary">
                {t("Entries close: ", "تُغلق الإضافات: ")}
                {dateText(capsule.closeAt)}
              </p>
            )}
            <p className="secondary">
              {capsule.status === "Open"
                ? t(
                    "This capsule is open. Take your time looking back.",
                    "الكبسولة مفتوحة. خذ وقتك في استعادة الذكريات.",
                  )
                : t(
                    "Until then, your memories are just for the future.",
                    "حتى ذلك اليوم، ذكرياتك مخصصة للمستقبل.",
                  )}
            </p>
            {capsule.status === "Collecting" && capsule.isOwner !== false && (
              <div className="aside-actions">
                <button className="text-button" onClick={() => openModal("schedule")}>
                  {t("Edit schedule", "تعديل الموعد")}
                  <Icon name="arrow" size={15} />
                </button>
                <button className="text-button" onClick={() => openModal("close")}>
                  <Icon name="lock" size={15} />
                  {t("Close capsule", "إغلاق الكبسولة")}
                </button>
              </div>
            )}
          </div>
          <div className="panel">
            <div className="section-heading">
              <h2>{t("Together in this", "معًا في هذه الذكرى")}</h2>
              <span className="secondary">{capsule.members.length}</span>
            </div>
            {capsule.members.map((m, i) => (
              <div className="member-row" key={i}>
                <span className={`avatar avatar-${i % 3}`}>{m}</span>
                <div>
                  <strong>
                    {i === 0 ? name : ["Jamie Parker", "Mia Chen", "Alex Morgan"][i - 1]}
                  </strong>
                  <span>
                    {i === 0
                      ? capsule.isOwner === false
                        ? t("You · Member", "أنت · عضو")
                        : t("You · Owner", "أنت · المالك")
                      : i === 1 && capsule.isOwner === false
                        ? t("Owner", "المالك")
                        : t("Member", "عضو")}
                  </span>
                </div>
              </div>
            ))}
            {(sentInvites[capsule.id] || []).map((e) => (
              <div className="member-row" key={e}>
                <Icon name="mail" size={18} />
                <div>
                  <strong>{e}</strong>
                  <span>{t("Invitation pending", "الدعوة قيد الانتظار")}</span>
                </div>
              </div>
            ))}
            {capsule.type === "Group" && capsule.isOwner !== false && (
              <button className="button outline full" onClick={() => openModal("invite")}>
                <Icon name="plus" size={15} />
                {t("Invite someone", "دعوة شخص")}
              </button>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
