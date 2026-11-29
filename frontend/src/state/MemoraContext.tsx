import { createContext, useContext, useRef, useState, type ReactNode } from "react";
import { initialCapsules, referenceDate } from "../data/capsules";
import type { Capsule, Entry } from "../types/memora";

function useMemoraState() {
  const [lang, setLang] = useState<"en" | "ar">("en");
  const ar = lang === "ar";
  const t = (en: string, arabic: string) => (ar ? arabic : en);
  const [page, setPage] = useState("capsules");
  const [filter, setFilter] = useState("All capsules");
  const [capsules, setCapsules] = useState(initialCapsules);
  const [selected, setSelected] = useState<number | null>(null);
  const [modal, setModal] = useState<"create" | "invite" | "schedule" | "close" | null>(null);
  const [toast, setToast] = useState("");
  const [auth, setAuth] = useState<"login" | "register" | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [entryText, setEntryText] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [entries, setEntries] = useState<Record<number, Entry[]>>({});
  const [invites, setInvites] = useState(["The people who feel like home", "A year from now"]);
  const [sentInvites, setSentInvites] = useState<Record<number, string[]>>({});
  const [name, setName] = useState("Sarah Mitchell");
  const [email, setEmail] = useState("sarah.mitchell@email.com");
  const [notify, setNotify] = useState(true);
  const uploadRef = useRef<HTMLInputElement>(null);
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
    })[status];
  const dateText = (date: string) =>
    new Date(date + "T12:00:00").toLocaleDateString(ar ? "ar" : "en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const days = (date: string) =>
    Math.max(
      0,
      Math.round((new Date(date + "T00:00:00").getTime() - referenceDate.getTime()) / 86400000),
    );
  const title = (c: Capsule) => (ar ? c.ar : c.title);
  return {
    lang,
    setLang,
    ar,
    t,
    page,
    setPage,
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
    attachments,
    setAttachments,
    entries,
    setEntries,
    invites,
    setInvites,
    sentInvites,
    setSentInvites,
    name,
    setName,
    email,
    setEmail,
    notify,
    setNotify,
    uploadRef,
    capsule,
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
  return <MemoraContext.Provider value={value}>{children}</MemoraContext.Provider>;
}

export function useMemora() {
  const value = useContext(MemoraContext);
  if (!value) throw new Error("useMemora must be used inside MemoraProvider");
  return value;
}
