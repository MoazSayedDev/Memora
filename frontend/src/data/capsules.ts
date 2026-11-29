import type { Capsule } from "../types/memora";

export const referenceDate = new Date();
referenceDate.setHours(0, 0, 0, 0);
export function demoDate(offset: number) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export const initialCapsules: Capsule[] = [
  {
    id: 1,
    title: "A little of life, lately",
    ar: "شيء من الحياة، مؤخرًا",
    description: "The ordinary days we’ll want to remember.",
    descriptionAr: "أيام عادية سنرغب في تذكّرها.",
    status: "Collecting",
    date: demoDate(211),
    members: ["S"],
    entries: 12,
    type: "Personal",
  },
  {
    id: 2,
    title: "Letters to our future selves",
    ar: "رسائل إلى أنفسنا في المستقبل",
    description: "A few words for who we’re becoming.",
    descriptionAr: "بعض الكلمات لمن سنصبح.",
    status: "Closed",
    date: demoDate(12),
    members: ["S", "J", "M"],
    entries: 8,
    type: "Group",
  },
  {
    id: 3,
    title: "Our summer, together",
    ar: "صيفنا معًا",
    description: "Salt air, long evenings, and all of us.",
    descriptionAr: "هواء البحر والأمسيات الطويلة ورفقتنا.",
    status: "Collecting",
    date: demoDate(90),
    members: ["S", "J", "M", "A"],
    entries: 24,
    type: "Group",
  },
  {
    id: 4,
    title: "Before we turned 30",
    ar: "قبل أن نبلغ الثلاثين",
    description: "Small dreams. Big feelings. A whole decade.",
    descriptionAr: "أحلام صغيرة، ومشاعر كبيرة، وعقد كامل.",
    status: "Open",
    date: demoDate(-184),
    members: ["S", "J"],
    entries: 18,
    type: "Group",
  },
  {
    id: 5,
    title: "For a rainy day",
    ar: "ليوم نحتاج فيه الدفء",
    description: "A collection of things that feel like home.",
    descriptionAr: "مجموعة أشياء تشبه دفء البيت.",
    status: "Closed",
    date: demoDate(212),
    members: ["S"],
    entries: 6,
    type: "Personal",
  },
  {
    id: 6,
    title: "The beginning of us",
    ar: "بدايتنا",
    description: "Keeping the very first chapters safe.",
    descriptionAr: "نحتفظ بالفصول الأولى بأمان.",
    status: "Collecting",
    date: demoDate(256),
    members: ["S", "J"],
    entries: 9,
    type: "Group",
  },
];
