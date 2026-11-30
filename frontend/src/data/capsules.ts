import type { ApiCapsule } from "../api/capsules";
import type { CapsuleStatus, MockCapsule } from "../types/memora";

export const referenceDate = new Date();
referenceDate.setHours(0, 0, 0, 0);
export function demoDate(offset: number) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export const initialCapsules: MockCapsule[] = [
  {
    id: "1",
    title: "A little of life, lately",
    description: "The ordinary days we’ll want to remember.",
    status: "Collecting",
    openAt: demoDate(211),
    members: ["S"],
    entries: 12,
    type: "Personal",
  },
  {
    id: "2",
    title: "Letters to our future selves",
    description: "A few words for who we’re becoming.",
    status: "Closed",
    openAt: demoDate(12),
    members: ["S", "J", "M"],
    entries: 8,
    type: "Group",
  },
  {
    id: "3",
    title: "Our summer, together",
    description: "Salt air, long evenings, and all of us.",
    status: "Collecting",
    openAt: demoDate(90),
    members: ["S", "J", "M", "A"],
    entries: 24,
    type: "Group",
  },
  {
    id: "4",
    title: "Before we turned 30",
    description: "Small dreams. Big feelings. A whole decade.",
    status: "Open",
    openAt: demoDate(-184),
    members: ["S", "J"],
    entries: 18,
    type: "Group",
  },
  {
    id: "5",
    title: "For a rainy day",
    description: "A collection of things that feel like home.",
    status: "Closed",
    openAt: demoDate(212),
    members: ["S"],
    entries: 6,
    type: "Personal",
  },
  {
    id: "6",
    title: "The beginning of us",
    description: "Keeping the very first chapters safe.",
    status: "Collecting",
    openAt: demoDate(256),
    members: ["S", "J"],
    entries: 9,
    type: "Group",
  },
];

export const capsuleStatusByApi: Record<ApiCapsule["status"], CapsuleStatus> = {
  DRAFT: "Draft",
  COLLECTING: "Collecting",
  CLOSED: "Closed",
  OPEN: "Open",
  CANCELLED: "Cancelled",
};

export function adaptApiCapsuleToMock(capsule: ApiCapsule, userId: string): MockCapsule {
  return {
    id: capsule.id,
    title: capsule.title,
    description: capsule.description ?? "",
    status: capsuleStatusByApi[capsule.status],
    openAt: capsule.openAt?.slice(0, 10) ?? null,
    closeAt: capsule.closeAt?.slice(0, 10),
    members: capsule.type === "GROUP" ? ["S", "J"] : ["S"],
    entries: 0,
    type: capsule.type === "GROUP" ? "Group" : "Personal",
    isOwner: capsule.ownerId === userId,
  };
}
