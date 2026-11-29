import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import CapsuleBadge from "../components/CapsuleBadge";
import AvatarGroup from "../components/AvatarGroup";

export default function CapsulesPage() {
  const {
    ar,
    t,
    filter,
    setFilter,
    capsules,
    setSelected,
    setEntryText,
    setAttachments,
    openModal,
    statusText,
    days,
    title,
  } = useMemora();

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            {t("KEEP TODAY. OPEN TOMORROW.", "احتفظ باليوم. وافتحه غدًا.")}
          </div>
          <h1>
            {t("My capsules", "كبسولاتي")}
            <span className="heading-period">.</span>
          </h1>
          <p>
            {t(
              "Little pieces of life, waiting for the right moment.",
              "تفاصيل صغيرة من الحياة، تنتظر اللحظة المناسبة.",
            )}
          </p>
        </div>
        <button className="button primary" onClick={() => openModal("create")}>
          <Icon name="plus" size={17} />
          {t("New capsule", "كبسولة جديدة")}
        </button>
      </div>
      <div className="overview-line">
        <span>
          <strong>{capsules.length}</strong> {t("capsules tucked away", "كبسولات محفوظة")}
        </span>
        <span className="overview-dot" />
        <span>
          <strong>{capsules.reduce((n, c) => n + c.entries, 0)}</strong>{" "}
          {t("memories kept", "ذكرى محفوظة")}
        </span>
      </div>
      <div className="list-toolbar">
        <div className="tabs" role="tablist" aria-label={t("Filter capsules", "تصفية الكبسولات")}>
          {["All capsules", "Collecting", "Closed", "Open"].map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              className={filter === f ? "selected" : ""}
              onClick={() => setFilter(f)}
            >
              {f === "All capsules" ? t("All capsules", "كل الكبسولات") : statusText(f)}
              {f === "All capsules" && <span>{capsules.length}</span>}
            </button>
          ))}
        </div>
        <span className="sort-label">
          <Icon name="calendar" size={15} />
          {t("Opening date", "تاريخ الفتح")}
        </span>
      </div>
      <div className="capsule-grid">
        {capsules
          .filter((c) => filter === "All capsules" || c.status === filter)
          .sort((a, b) => a.date.localeCompare(b.date))
          .map((c) => (
            <button
              key={c.id}
              className={`capsule-card ${c.status === "Closed" ? "is-locked" : ""}`}
              onClick={() => {
                setSelected(c.id);
                setEntryText("");
                setAttachments([]);
              }}
            >
              <div className="card-top">
                <div
                  className={`icon-tile ${c.status === "Closed" && days(c.date) <= 30 ? "soon-tile" : ""}`}
                >
                  <Icon
                    name={c.status === "Closed" ? "lock" : c.status === "Open" ? "unlock" : "box"}
                    size={25}
                  />
                </div>
                <CapsuleBadge capsule={c} />
              </div>
              <h2>{title(c)}</h2>
              <p className="card-description">{ar ? c.descriptionAr : c.description}</p>
              <div
                className={`opening-info ${c.status !== "Open" && days(c.date) <= 30 ? "soon" : ""}`}
              >
                <Icon name={c.status === "Open" ? "unlock" : "clock"} size={16} />
                <span>
                  {c.status === "Open"
                    ? t("Ready to rediscover", "جاهزة لتكتشفها مجددًا")
                    : t(`Opens in ${days(c.date)} days`, `تُفتح خلال ${days(c.date)} يومًا`)}
                </span>
              </div>
              <div className="card-bottom">
                <div className="card-members">
                  <AvatarGroup members={c.members} />
                  <span>
                    {c.members.length === 1
                      ? t("Just you", "أنت فقط")
                      : t(`${c.members.length} members`, `${c.members.length} أعضاء`)}
                  </span>
                </div>
                <span className="entry-count">
                  {c.entries} {t("memories", "ذكرى")}
                </span>
              </div>
            </button>
          ))}
      </div>
      <div className="gentle-note">
        <div className="note-icon">
          <Icon name="lock" size={19} />
        </div>
        <div>
          <strong>{t("Out of sight. Close to heart.", "بعيدة عن العين، قريبة من القلب.")}</strong>
          <p>
            {t(
              "Once a capsule is closed, its memories stay tucked away until opening day. Some things are worth the wait.",
              "عندما تُغلق الكبسولة، تبقى ذكرياتها مخفية حتى يوم الفتح. بعض الأشياء تستحق الانتظار.",
            )}
          </p>
        </div>
      </div>
      <footer className="page-footer">
        <span>memora</span>
        <span>{t("A thoughtful place for your memories.", "مكان هادئ لذكرياتك.")}</span>
        <Icon name="box" size={15} />
      </footer>
    </>
  );
}
