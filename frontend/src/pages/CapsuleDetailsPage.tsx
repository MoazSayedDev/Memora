import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../api/client";
import { getCapsule, type ApiCapsule } from "../api/capsules";
import { createEntry, deleteEntry, listEntries, updateEntry, type ApiEntry } from "../api/entries";
import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import CapsuleBadge from "../components/CapsuleBadge";
import { adaptApiCapsuleToMock, capsuleStatusByApi } from "../data/capsules";

const entryPageSize = 10;

function getEntryErrorMessage(error: unknown, t: (en: string, arabic: string) => string): string {
  if (!(error instanceof ApiError)) {
    return error instanceof Error
      ? error.message
      : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
  }
  if (error.status === 0) return t("Cannot reach the server", "تعذر الاتصال بالخادم");
  if (error.status === 400) return error.message;
  if (error.status === 403) {
    return t(
      "You do not have permission to change memories in this capsule.",
      "ليس لديك إذن لتغيير الذكريات في هذه الكبسولة.",
    );
  }
  if (error.status === 404) {
    return t(
      "This capsule or memory could not be found.",
      "تعذر العثور على هذه الكبسولة أو الذكرى.",
    );
  }
  if (error.status === 429) {
    return t("Too many attempts, try again in a minute", "محاولات كثيرة، حاول مجددًا بعد دقيقة");
  }
  return error.message;
}

export default function CapsuleDetailsPage() {
  const {
    t,
    ar,
    user,
    setCapsules,
    setSelected,
    entryText,
    setEntryText,
    sentInvites,
    name,
    capsule,
    notifyUser,
    openModal,
    dateText,
    days,
    refreshedCapsule,
    updateApiCapsule,
  } = useMemora();
  const [apiCapsule, setApiCapsule] = useState<ApiCapsule | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);
  const [entries, setEntries] = useState<ApiEntry[]>([]);
  const [entriesLoading, setEntriesLoading] = useState(false);
  const [entriesError, setEntriesError] = useState<unknown>(null);
  const [entriesRetry, setEntriesRetry] = useState(0);
  const [entriesPage, setEntriesPage] = useState(1);
  const [entriesTotalPages, setEntriesTotalPages] = useState(1);
  const [entrySubmitting, setEntrySubmitting] = useState(false);
  const [entryMutationError, setEntryMutationError] = useState<string | null>(null);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");
  const [workingEntryId, setWorkingEntryId] = useState<string | null>(null);
  const capsuleId = capsule?.id;

  useEffect(() => {
    if (!capsuleId) return;
    let active = true;
    setLoading(true);
    setError(null);
    setApiCapsule(null);
    void getCapsule(capsuleId)
      .then((response) => {
        if (!active) return;
        setApiCapsule(response);
        const apiMock = adaptApiCapsuleToMock(response, user?.id ?? "");
        setCapsules((previous) =>
          previous.map((current) =>
            current.id !== response.id ? current : { ...apiMock, entries: current.entries },
          ),
        );
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [capsuleId, retry, setCapsules, user?.id]);

  useEffect(() => {
    if (refreshedCapsule?.id === capsuleId) setApiCapsule(refreshedCapsule);
  }, [capsuleId, refreshedCapsule]);

  useEffect(() => {
    if (!capsuleId || !apiCapsule) return;
    let active = true;
    setEntries([]);
    setEntriesPage(1);
    setEntriesTotalPages(1);
    setEntriesError(null);
    setEntriesLoading(true);
    void listEntries(capsuleId, { page: 1, limit: entryPageSize })
      .then((response) => {
        if (!active) return;
        setEntries(response.items);
        setEntriesPage(response.pagination.page);
        setEntriesTotalPages(response.pagination.totalPages);
      })
      .catch((requestError: unknown) => {
        if (active) setEntriesError(requestError);
      })
      .finally(() => {
        if (active) setEntriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiCapsule?.status, capsuleId, entriesRetry]);

  async function loadMoreEntries() {
    if (!capsuleId || entriesLoading) return;
    const page = entries.length === 0 ? 1 : entriesPage + 1;
    setEntriesLoading(true);
    setEntriesError(null);
    try {
      const response = await listEntries(capsuleId, { page, limit: entryPageSize });
      setEntries((previous) => {
        if (page === 1) return response.items;
        const existing = new Set(previous.map((entry) => entry.id));
        return [...previous, ...response.items.filter((entry) => !existing.has(entry.id))];
      });
      setEntriesPage(response.pagination.page);
      setEntriesTotalPages(response.pagination.totalPages);
    } catch (requestError) {
      setEntriesError(requestError);
    } finally {
      setEntriesLoading(false);
    }
  }

  async function submitEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!capsuleId || entrySubmitting) return;
    if (!entryText.trim()) {
      setEntryMutationError(t("Write a memory before saving.", "اكتب ذكرى قبل حفظها."));
      return;
    }
    setEntrySubmitting(true);
    setEntryMutationError(null);
    try {
      const entry = await createEntry(capsuleId, entryText);
      setEntries((previous) =>
        previous.some((current) => current.id === entry.id) ? previous : [...previous, entry],
      );
      setEntriesTotalPages((previous) =>
        Math.max(previous, Math.ceil((entries.length + 1) / entryPageSize)),
      );
      setEntryText("");
      notifyUser(t("A little memory, safely kept.", "ذكرى صغيرة، محفوظة بأمان."));
    } catch (requestError) {
      setEntryMutationError(getEntryErrorMessage(requestError, t));
    } finally {
      setEntrySubmitting(false);
    }
  }

  async function saveEntry(entryId: string) {
    if (!capsuleId || workingEntryId) return;
    setWorkingEntryId(entryId);
    setEntryMutationError(null);
    try {
      const updated = await updateEntry(capsuleId, entryId, editingText);
      setEntries((previous) =>
        previous.map((entry) => (entry.id === updated.id ? updated : entry)),
      );
      setEditingEntryId(null);
      setEditingText("");
    } catch (requestError) {
      setEntryMutationError(getEntryErrorMessage(requestError, t));
    } finally {
      setWorkingEntryId(null);
    }
  }

  async function removeEntry(entryId: string) {
    if (
      !capsuleId ||
      workingEntryId ||
      !window.confirm(t("Delete this memory?", "هل تريد حذف هذه الذكرى؟"))
    ) {
      return;
    }
    setWorkingEntryId(entryId);
    setEntryMutationError(null);
    try {
      await deleteEntry(capsuleId, entryId);
      setEntries((previous) => previous.filter((entry) => entry.id !== entryId));
      setEntriesRetry((value) => value + 1);
    } catch (requestError) {
      setEntryMutationError(getEntryErrorMessage(requestError, t));
    } finally {
      setWorkingEntryId(null);
    }
  }

  if (!capsule) return null;
  const backButton = (
    <button className="back-link" onClick={() => setSelected(null)}>
      <Icon name="arrow" size={16} />
      {t("All capsules", "كل الكبسولات")}
    </button>
  );
  if (loading) {
    return (
      <>
        {backButton}
        <div className="empty-state panel" role="status">
          <p>{t("Loading capsule...", "جارٍ تحميل الكبسولة...")}</p>
        </div>
      </>
    );
  }
  if (error !== null || !apiCapsule) {
    const notFound = error instanceof ApiError && error.status === 404;
    const errorMessage = notFound
      ? t("Capsule not found.", "لم يتم العثور على الكبسولة.")
      : error instanceof ApiError
        ? error.status === 0
          ? t("Cannot reach the server", "تعذر الاتصال بالخادم")
          : error.message
        : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");
    return (
      <>
        {backButton}
        <div className="empty-state panel" role="alert">
          <p className="error">{errorMessage}</p>
          <button className="button outline" onClick={() => setRetry((value) => value + 1)}>
            {t("Retry", "إعادة المحاولة")}
          </button>
        </div>
      </>
    );
  }
  const isOwner = apiCapsule.ownerId === user?.id;
  const status = capsuleStatusByApi[apiCapsule.status];
  const openAt = apiCapsule.openAt;
  const closeAt = apiCapsule.closeAt;
  return (
    <>
      {backButton}
      <div className="page-heading detail-heading">
        <div>
          <div className="detail-badge">
            <CapsuleBadge capsule={{ ...capsule, status }} />
            <span className="secondary">
              {apiCapsule.type === "PERSONAL"
                ? t("Personal capsule", "كبسولة شخصية")
                : t("Group capsule", "كبسولة جماعية")}
            </span>
          </div>
          <h1>{apiCapsule.title}</h1>
          <p>{apiCapsule.description ?? ""}</p>
        </div>
        {(status === "Draft" || status === "Collecting") && (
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
          {status === "Closed" && (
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
              {openAt ? (
                <>
                  <span className={days(openAt) <= 30 ? "soon" : ""}>
                    {t(`Opens in ${days(openAt)} days`, `تُفتح خلال ${days(openAt)} يومًا`)}
                  </span>
                  <div className="secondary">{dateText(openAt)}</div>
                </>
              ) : (
                <span>{t("No opening date set", "لم يُحدد تاريخ للفتح")}</span>
              )}
            </div>
          )}
          {status !== "Open" && (
            <p className="secondary">
              {t(
                "Memories stay private until the capsule opens.",
                "تبقى الذكريات خاصة حتى تُفتح الكبسولة.",
              )}
            </p>
          )}
          {(status === "Draft" || status === "Collecting") && (
            <form noValidate className="panel entry-form" onSubmit={submitEntry}>
              <label htmlFor="entry-text" className="section-label">
                {t("Something to remember", "شيء يستحق التذكر")}
              </label>
              <textarea
                id="entry-text"
                maxLength={5000}
                value={entryText}
                onChange={(event) => setEntryText(event.target.value)}
                placeholder={t(
                  "A thought, a moment, a note to your future self…",
                  "فكرة، لحظة، رسالة إلى نفسك في المستقبل…",
                )}
                rows={4}
              />
              {entryMutationError && (
                <p className="error" role="alert">
                  {entryMutationError}
                </p>
              )}
              <div className="entry-actions">
                <button type="button" className="text-button" disabled>
                  <Icon name="attach" size={17} />
                  {t("Attachments coming soon", "المرفقات قريبًا")}
                </button>
                <button className="button outline" type="submit" disabled={entrySubmitting}>
                  {entrySubmitting
                    ? t("Saving...", "جارٍ الحفظ...")
                    : t("Keep this memory", "احفظ هذه الذكرى")}
                  <Icon name="arrow" size={15} />
                </button>
              </div>
            </form>
          )}
          <div className="section-heading">
            <h2>{t("The memories inside", "الذكريات بالداخل")}</h2>
          </div>
          {entryMutationError && status !== "Draft" && status !== "Collecting" && (
            <p className="error" role="alert">
              {entryMutationError}
            </p>
          )}
          {entries.length === 0 && entriesLoading ? (
            <p role="status">{t("Loading memories...", "جارٍ تحميل الذكريات...")}</p>
          ) : entries.length === 0 && entriesError !== null ? (
            <div className="empty-state panel" role="alert">
              <p className="error">{getEntryErrorMessage(entriesError, t)}</p>
              <button
                className="button outline"
                onClick={() => setEntriesRetry((value) => value + 1)}
              >
                {t("Retry", "إعادة المحاولة")}
              </button>
            </div>
          ) : entries.length === 0 ? (
            <p className="secondary">{t("No memories yet.", "لا توجد ذكريات بعد.")}</p>
          ) : (
            entries.map((entry) => {
              const authorName = entry.author.username
                ? `@${entry.author.username}`
                : entry.author.name;
              const entryDate = new Date(entry.createdAt).toLocaleDateString(ar ? "ar" : "en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
              });
              const isOwnEntry = entry.author.id === user?.id;
              return (
                <article className="panel memory-entry" key={entry.id}>
                  <div className="memory-author">
                    <span className="profile-avatar small">{authorName.charAt(0)}</span>
                    <strong>{authorName}</strong>
                    <span>{entryDate}</span>
                  </div>
                  {editingEntryId === entry.id &&
                  isOwnEntry &&
                  (status === "Draft" || status === "Collecting") ? (
                    <form
                      noValidate
                      onSubmit={(event) => {
                        event.preventDefault();
                        void saveEntry(entry.id);
                      }}
                    >
                      <textarea
                        maxLength={5000}
                        value={editingText}
                        onChange={(event) => setEditingText(event.target.value)}
                        rows={3}
                      />
                      <div className="entry-actions">
                        <button
                          type="button"
                          className="button outline"
                          disabled={workingEntryId !== null}
                          onClick={() => {
                            setEditingEntryId(null);
                            setEditingText("");
                            setEntryMutationError(null);
                          }}
                        >
                          {t("Cancel", "إلغاء")}
                        </button>
                        <button
                          className="button primary"
                          type="submit"
                          disabled={workingEntryId === entry.id}
                        >
                          {workingEntryId === entry.id
                            ? t("Saving...", "جارٍ الحفظ...")
                            : t("Save changes", "حفظ التغييرات")}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <p>{entry.text}</p>
                      {isOwnEntry && (status === "Draft" || status === "Collecting") && (
                        <div className="entry-actions">
                          <button
                            type="button"
                            className="text-button"
                            disabled={workingEntryId !== null}
                            onClick={() => {
                              setEditingEntryId(entry.id);
                              setEditingText(entry.text);
                              setEntryMutationError(null);
                            }}
                          >
                            {t("Edit", "تعديل")}
                          </button>
                          <button
                            type="button"
                            className="text-button"
                            disabled={workingEntryId !== null}
                            onClick={() => void removeEntry(entry.id)}
                          >
                            {workingEntryId === entry.id
                              ? t("Deleting...", "جارٍ الحذف...")
                              : t("Delete", "حذف")}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </article>
              );
            })
          )}
          {entriesError !== null && entries.length > 0 && (
            <p className="error" role="alert">
              {getEntryErrorMessage(entriesError, t)}
            </p>
          )}
          {entriesError === null && entries.length > 0 && entriesPage < entriesTotalPages && (
            <button
              className="button outline"
              onClick={() => void loadMoreEntries()}
              disabled={entriesLoading}
            >
              {entriesLoading ? t("Loading...", "جارٍ التحميل...") : t("Load more", "تحميل المزيد")}
            </button>
          )}
          {entriesError !== null && entries.length > 0 && (
            <button
              className="button outline"
              onClick={() => void loadMoreEntries()}
              disabled={entriesLoading}
            >
              {t("Retry", "إعادة المحاولة")}
            </button>
          )}
          <div className="timeline-end">
            <span />
            {t("Every memory starts with a moment.", "كل ذكرى تبدأ بلحظة.")}
            <span />
          </div>
        </section>
        <aside className="detail-aside">
          <div className="panel">
            <h2>{t("A date to look forward to", "موعد ننتظره")}</h2>
            <div className="schedule-date">
              <Icon name="calendar" size={20} />
              <div>
                <span>{t("Opening day", "يوم الفتح")}</span>
                <strong>{openAt ? dateText(openAt) : t("Not scheduled", "لم يُحدد موعد")}</strong>
              </div>
            </div>
            {closeAt && (
              <p className="secondary">
                {t("Entries close: ", "تُغلق الإضافات: ")}
                {dateText(closeAt)}
              </p>
            )}
            <p className="secondary">
              {status === "Open"
                ? t(
                    "This capsule is open. Take your time looking back.",
                    "الكبسولة مفتوحة. خذ وقتك في استعادة الذكريات.",
                  )
                : t(
                    "Until then, your memories are just for the future.",
                    "حتى ذلك اليوم، ذكرياتك مخصصة للمستقبل.",
                  )}
            </p>
            {isOwner && status !== "Open" && (
              <div className="aside-actions">
                {(status === "Draft" || status === "Collecting") && (
                  <>
                    <button className="text-button" onClick={() => openModal("schedule")}>
                      {t("Edit schedule", "تعديل الموعد")}
                      <Icon name="arrow" size={15} />
                    </button>
                    {status === "Collecting" && (
                      <button className="text-button" onClick={() => openModal("close")}>
                        <Icon name="lock" size={15} />
                        {t("Close capsule", "إغلاق الكبسولة")}
                      </button>
                    )}
                    <button className="text-button" onClick={() => openModal("cancel")}>
                      {t("Cancel capsule", "إلغاء الكبسولة")}
                    </button>
                  </>
                )}
                <button className="text-button" onClick={() => openModal("delete")}>
                  {t("Delete capsule", "حذف الكبسولة")}
                </button>
              </div>
            )}
          </div>
          <div className="panel">
            <div className="section-heading">
              <h2>{t("Together in this", "معًا في هذه الذكرى")}</h2>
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
                      ? !isOwner
                        ? t("You · Member", "أنت · عضو")
                        : t("You · Owner", "أنت · المالك")
                      : i === 1 && !isOwner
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
            {apiCapsule.type === "GROUP" && isOwner && (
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
