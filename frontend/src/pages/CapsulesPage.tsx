import { useEffect, useState } from "react";
import { ApiError } from "../api/client";
import { listCapsules, type ApiCapsule } from "../api/capsules";
import type { Capsule } from "../types/memora";
import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import CapsuleBadge from "../components/CapsuleBadge";

const pageSize = 6;

const statusByApi: Record<ApiCapsule["status"], Capsule["status"]> = {
  DRAFT: "Draft",
  COLLECTING: "Collecting",
  CLOSED: "Closed",
  OPEN: "Open",
  CANCELLED: "Cancelled",
};

const apiStatusByFilter: Record<string, ApiCapsule["status"] | undefined> = {
  "All capsules": undefined,
  Collecting: "COLLECTING",
  Closed: "CLOSED",
  Open: "OPEN",
};

function toCapsule(capsule: ApiCapsule, userId: string): Capsule {
  return {
    ...capsule,
    status: statusByApi[capsule.status],
    isOwner: capsule.ownerId === userId,
  };
}

export default function CapsulesPage() {
  const {
    t,
    user,
    filter,
    setFilter,
    openApiCapsule,
    setEntryText,
    setAttachments,
    openModal,
    statusText,
    days,
  } = useMemora();
  const [page, setPage] = useState(1);
  const [capsules, setCapsules] = useState<Capsule[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [retry, setRetry] = useState(0);

  const status = apiStatusByFilter[filter] ?? undefined;
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void listCapsules({ status, page, limit: pageSize })
      .then((response) => {
        if (!active) return;
        setCapsules(response.items.map((capsule) => toCapsule(capsule, user?.id ?? "")));
        setTotal(response.pagination.total);
        setTotalPages(Math.max(1, response.pagination.totalPages));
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
  }, [status, page, retry, user?.id]);

  const errorMessage =
    error instanceof ApiError
      ? error.status === 0
        ? t("Cannot reach the server", "تعذر الاتصال بالخادم")
        : error.message
      : t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى.");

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
          <strong>{total}</strong> {t("capsules tucked away", "كبسولات محفوظة")}
        </span>
      </div>
      <div className="list-toolbar">
        <div className="tabs" role="tablist" aria-label={t("Filter capsules", "تصفية الكبسولات")}>
          {["All capsules", "Collecting", "Closed", "Open"].map((item) => (
            <button
              key={item}
              role="tab"
              aria-selected={filter === item}
              className={filter === item ? "selected" : ""}
              onClick={() => {
                setFilter(item);
                setPage(1);
              }}
            >
              {item === "All capsules" ? t("All capsules", "كل الكبسولات") : statusText(item)}
              {item === "All capsules" && filter === "All capsules" && <span>{total}</span>}
            </button>
          ))}
        </div>
        <span className="sort-label">
          <Icon name="calendar" size={15} />
          {t("Recently added", "أضيفت مؤخرًا")}
        </span>
      </div>
      {loading ? (
        <div className="empty-state panel" role="status">
          <p>{t("Loading capsules...", "جارٍ تحميل الكبسولات...")}</p>
        </div>
      ) : error !== null ? (
        <div className="empty-state panel" role="alert">
          <p className="error">{errorMessage}</p>
          <button className="button outline" onClick={() => setRetry((value) => value + 1)}>
            {t("Retry", "إعادة المحاولة")}
          </button>
        </div>
      ) : capsules.length === 0 ? (
        <div className="empty-state panel">
          <Icon name="box" size={28} />
          <h2>{t("Nothing tucked away just yet.", "لا توجد كبسولات محفوظة بعد.")}</h2>
          <p>{t("Your capsules will find a home here.", "ستجد كبسولاتك مكانها هنا.")}</p>
        </div>
      ) : (
        <div className="capsule-grid">
          {capsules.map((capsule) => (
            <button
              key={capsule.id}
              className={`capsule-card ${capsule.status === "Closed" ? "is-locked" : ""}`}
              onClick={() => {
                openApiCapsule(capsule);
                setEntryText("");
                setAttachments([]);
              }}
            >
              <div className="card-top">
                <div
                  className={`icon-tile ${
                    capsule.status === "Closed" &&
                    capsule.openAt !== null &&
                    days(capsule.openAt) <= 30
                      ? "soon-tile"
                      : ""
                  }`}
                >
                  <Icon
                    name={
                      capsule.status === "Closed"
                        ? "lock"
                        : capsule.status === "Open"
                          ? "unlock"
                          : "box"
                    }
                    size={25}
                  />
                </div>
                <CapsuleBadge capsule={capsule} />
              </div>
              <h2>{capsule.title}</h2>
              <p className="card-description">{capsule.description ?? ""}</p>
              <div
                className={`opening-info ${
                  capsule.status !== "Open" && capsule.openAt !== null && days(capsule.openAt) <= 30
                    ? "soon"
                    : ""
                }`}
              >
                <Icon name={capsule.status === "Open" ? "unlock" : "clock"} size={16} />
                <span>
                  {capsule.status === "Open"
                    ? t("Ready to rediscover", "جاهزة لتكتشفها مجددًا")
                    : capsule.openAt
                      ? t(
                          `Opens in ${days(capsule.openAt)} days`,
                          `تُفتح خلال ${days(capsule.openAt)} يومًا`,
                        )
                      : capsule.status === "Draft"
                        ? t("Not scheduled yet", "لم يُحدد موعد بعد")
                        : t("No opening date set", "لم يُحدد تاريخ للفتح")}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
      {!loading && error === null && (
        <div className="pagination-controls" aria-label={t("Capsule pages", "صفحات الكبسولات")}>
          <button
            className="button outline"
            disabled={page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <Icon name="arrow" size={15} />
            {t("Previous", "السابق")}
          </button>
          <span>{t(`Page ${page} of ${totalPages}`, `الصفحة ${page} من ${totalPages}`)}</span>
          <button
            className="button outline"
            disabled={page >= totalPages}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            {t("Next", "التالي")}
            <Icon name="arrow" size={15} />
          </button>
        </div>
      )}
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
