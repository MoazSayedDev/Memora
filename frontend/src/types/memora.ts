export type Capsule = {
  id: number;
  title: string;
  ar: string;
  description: string;
  descriptionAr: string;
  status: "Collecting" | "Closed" | "Open";
  date: string;
  members: string[];
  entries: number;
  type: string;
  closeDate?: string;
  isOwner?: boolean;
};

export type Entry = { text: string; files: string[]; date: string };
