import type { ApiCapsule } from "../api/capsules";

export type CapsuleStatus = "Collecting" | "Closed" | "Open" | "Draft" | "Cancelled";

export type Capsule = Omit<ApiCapsule, "status"> & {
  status: CapsuleStatus;
  isOwner: boolean;
};

export type MockCapsule = {
  id: string;
  title: string;
  description: string;
  status: CapsuleStatus;
  openAt: string | null;
  closeAt?: string;
  members: string[];
  entries: number;
  type: "Personal" | "Group";
  isOwner?: boolean;
  hasLocalMetadataChanges?: boolean;
};

export type Entry = { text: string; files: string[]; date: string };
