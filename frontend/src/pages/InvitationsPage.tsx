import { useMemora } from "../state/MemoraContext";
import Icon from "../components/Icon";
import { initialCapsules } from "../data/capsules";

export default function InvitationsPage() {
  const { t, setCapsules, invites, setInvites, notifyUser } = useMemora();

  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{t("BETTER, TOGETHER", "أجمل معًا")}</div>
          <h1>
            {t("Invitations", "الدعوات")}
            <span className="heading-period">.</span>
          </h1>
          <p>{t("Someone wants to make memories with you.", "هناك من يريد أن يصنع ذكريات معك.")}</p>
        </div>
      </div>
      <div className="narrow-content">
        <h2 className="section-title">
          {t("Waiting for your reply", "بانتظار ردك")}{" "}
          <span className="secondary">({invites.length})</span>
        </h2>
        {invites.length === 0 ? (
          <div className="empty-state panel">
            <Icon name="mail" size={28} />
            <h2>{t("You’re all caught up.", "لا توجد دعوات جديدة.")}</h2>
            <p>{t("New invitations will find a home here.", "ستجد الدعوات الجديدة هنا.")}</p>
          </div>
        ) : (
          invites.map((invite, i) => (
            <div className="panel invitation-card" key={invite}>
              <div className="icon-tile">
                <Icon name="mail" size={23} />
              </div>
              <div className="invite-copy">
                <span className="eyebrow">{t("A SHARED CAPSULE", "كبسولة مشتركة")}</span>
                <h2>
                  {i === 0 ? t(invite, "الأشخاص الذين يشبهون البيت") : t(invite, "بعد عام من الآن")}
                </h2>
                <p>
                  {t(
                    `${i === 0 ? "Jamie Parker" : "Mia Chen"} invited you to add your piece of the story.`,
                    `${i === 0 ? "جيمي باركر" : "ميا تشين"} يدعوك لإضافة جزء من حكايتك.`,
                  )}
                </p>
                <div className="invite-actions">
                  <button
                    className="button outline"
                    onClick={() => {
                      setCapsules((prev) => [
                        ...prev,
                        {
                          ...initialCapsules[2],
                          id: Date.now(),
                          title: invite,
                          ar: invite,
                          entries: 0,
                          isOwner: false,
                        },
                      ]);
                      setInvites((prev) => prev.filter((v) => v !== invite));
                      notifyUser(
                        t(
                          "You’ve joined the capsule. Find it in My capsules.",
                          "انضممت إلى الكبسولة. ستجدها في كبسولاتي.",
                        ),
                      );
                    }}
                  >
                    {t("Accept invitation", "قبول الدعوة")}
                    <Icon name="arrow" size={15} />
                  </button>
                  <button
                    className="text-button secondary"
                    onClick={() => {
                      setInvites((prev) => prev.filter((v) => v !== invite));
                      notifyUser(t("Invitation declined.", "تم رفض الدعوة."));
                    }}
                  >
                    {t("Not this time", "ليس هذه المرة")}
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
        <div className="gentle-note">
          <Icon name="people" size={21} />
          <p>
            {t(
              "Memories are personal. You choose who gets to be part of yours.",
              "الذكريات شخصية. أنت تختار من يشاركك إياها.",
            )}
          </p>
        </div>
      </div>
    </>
  );
}
