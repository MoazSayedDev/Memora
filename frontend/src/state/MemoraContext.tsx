import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { restoreSession, type AuthUser } from "../api/auth";
import type { ApiCapsule } from "../api/capsules";
import { setUnauthorizedHandler } from "../api/client";
import { adaptApiCapsuleToMock, initialCapsules, referenceDate } from "../data/capsules";
import type { MockCapsule } from "../types/memora";

type EmailLinkView = {
  type: "verify-email" | "reset-password";
  token: string | null;
};

function useMemoraState() {
  const [emailLink, setEmailLink] = useState<EmailLinkView | null>(() => {
    const { pathname, search } = window.location;
    if (pathname !== "/verify-email" && pathname !== "/reset-password") return null;
    return {
      type: pathname === "/verify-email" ? "verify-email" : "reset-password",
      token: new URLSearchParams(search).get("token"),
    };
  });
  const [lang, setLang] = useState<"en" | "ar">("en");
  const ar = lang === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [page, setPage] = useState("capsules");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [filter, setFilter] = useState("All capsules");
  const [capsules, setCapsules] = useState<MockCapsule[]>(initialCapsules);
  const [selected, setSelected] = useState<string | null>(null);
  const [modal, setModal] = useState<
    "create" | "invite" | "schedule" | "close" | "cancel" | "delete" | null
  >(null);
  const [toast, setToast] = useState("");
  const [auth, setAuth] = useState<"login" | "register" | "forgot" | null>(() =>
    window.location.pathname === "/forgot-password" ? "forgot" : null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [entryText, setEntryText] = useState("");
  const [refreshedCapsule, setRefreshedCapsule] = useState<ApiCapsule | null>(null);
  const [invites, setInvites] = useState(["The people who feel like home", "A year from now"]);
  const [sentInvites, setSentInvites] = useState<Record<string, string[]>>({});
  const [name] = useState("Sarah Mitchell");
  const [email] = useState("sarah.mitchell@email.com");
  const [notify, setNotify] = useState(true);
  const capsule = capsules.find((c) => c.id === selected);
  const notifyUser = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 4500);
  };
  const navigate = (next: string) => {
    setPage(next);
    setSelected(null);
    setErrors({});
  };
  const openModal = (next: typeof modal) => {
    setErrors({});
    setModal(next);
  };
  const statusText = (status: string) =>
    ({
      Collecting: t("Collecting", "قيد الجمع"),
      Closed: t("Closed", "مغلقة"),
      Open: t("Open", "مفتوحة"),
      Draft: t("Draft", "مسودة"),
      Cancelled: t("Cancelled", "ملغاة"),
    })[status];
  const dateText = (date: string) =>
    new Date(date.slice(0, 10) + "T12:00:00").toLocaleDateString(ar ? "ar" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const days = (date: string) =>
    Math.max(
      0,
      Math.round(
        (new Date(date.slice(0, 10) + "T00:00:00").getTime() - referenceDate.getTime()) / 86400000,
      ),
    );
  const title = (c: MockCapsule) => c.title;
  const openApiCapsule = (capsule: ApiCapsule) => {
    const mockCapsule = adaptApiCapsuleToMock(capsule, user?.id ?? "");
    setCapsules((previous) =>
      previous.some((item) => item.id === mockCapsule.id) ? previous : [...previous, mockCapsule],
    );
    setSelected(mockCapsule.id);
  };
  const updateApiCapsule = (apiCapsule: ApiCapsule) => {
    const updated = adaptApiCapsuleToMock(apiCapsule, user?.id ?? "");
    setCapsules((previous) =>
      previous.map((current) =>
        current.id === apiCapsule.id ? { ...updated, entries: current.entries } : current,
      ),
    );
    setRefreshedCapsule(apiCapsule);
  };
  return {
    emailLink,
    setEmailLink,
    lang,
    setLang,
    ar,
    t,
    page,
    setPage,
    user,
    setUser,
    authLoading,
    setAuthLoading,
    filter,
    setFilter,
    capsules,
    setCapsules,
    selected,
    setSelected,
    modal,
    setModal,
    toast,
    setToast,
    auth,
    setAuth,
    errors,
    setErrors,
    entryText,
    setEntryText,
    refreshedCapsule,
    updateApiCapsule,
    invites,
    setInvites,
    sentInvites,
    setSentInvites,
    name,
    email,
    notify,
    setNotify,
    capsule,
    openApiCapsule,
    notifyUser,
    navigate,
    openModal,
    statusText,
    dateText,
    days,
    title,
  };
}

const MemoraContext = createContext<ReturnType<typeof useMemoraState> | null>(null);

export function MemoraProvider({ children }: { children: ReactNode }) {
  const value = useMemoraState();
  const restorePromise = useRef<Promise<AuthUser | null> | null>(null);

  useEffect(() => {
    if (value.emailLink || window.location.pathname === "/forgot-password") {
      window.history.replaceState(null, "", "/");
      value.setAuthLoading(false);
      return () => setUnauthorizedHandler(null);
    }

    setUnauthorizedHandler(() => {
      value.setUser(null);
      value.setAuth("login");
      value.setErrors({});
    });

    if (!restorePromise.current) {
      restorePromise.current = restoreSession();
    }
    let active = true;
    void restorePromise.current
      .then((user) => {
        if (!active) return;
        value.setUser(user);
        value.setAuth(user ? null : "login");
      })
      .catch((error: unknown) => {
        if (!active) return;
        value.setUser(null);
        value.setAuth("login");
        value.setToast(
          error instanceof Error && error.message === "Network error"
            ? value.t("Cannot reach the server", "تعذر الاتصال بالخادم")
            : value.t("Unable to restore your session", "تعذر استعادة جلستك"),
        );
      })
      .finally(() => {
        if (active) value.setAuthLoading(false);
      });

    return () => {
      active = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  return <MemoraContext.Provider value={value}>{children}</MemoraContext.Provider>;
}

export function useMemora() {
  const value = useContext(MemoraContext);
  if (!value) throw new Error("useMemora must be used inside MemoraProvider");
  return value;
}
