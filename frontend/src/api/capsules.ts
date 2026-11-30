import type { Paginated } from "./types";
import { apiFetch } from "./client";

export type ApiCapsule = {
  id: string;
  ownerId: string;
  title: string;
  description: string | null;
  cover: string | null;
  type: "PERSONAL" | "GROUP";
  openAt: string | null;
  closeAt: string | null;
  closedAt: string | null;
  openedAt: string | null;
  status: "DRAFT" | "COLLECTING" | "CLOSED" | "OPEN" | "CANCELLED";
  createdAt: string;
  updatedAt: string;
};

type ListCapsulesOptions = {
  status?: ApiCapsule["status"];
  page: number;
  limit: number;
};

export type CreateCapsuleInput = {
  title: string;
  description?: string;
  type: ApiCapsule["type"];
  openAt?: string;
  closeAt?: string;
};

export type UpdateCapsuleScheduleInput = {
  openAt?: string | null;
  closeAt?: string | null;
};

export function listCapsules({
  status,
  page,
  limit,
}: ListCapsulesOptions): Promise<Paginated<ApiCapsule>> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (status) query.set("status", status);
  return apiFetch<Paginated<ApiCapsule>>(`/capsules?${query.toString()}`);
}

export function createCapsule(input: CreateCapsuleInput): Promise<ApiCapsule> {
  return apiFetch<ApiCapsule>("/capsules", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function getCapsule(id: string): Promise<ApiCapsule> {
  return apiFetch<ApiCapsule>(`/capsules/${encodeURIComponent(id)}`);
}

export function updateCapsuleSchedule(
  id: string,
  input: UpdateCapsuleScheduleInput,
): Promise<ApiCapsule> {
  return apiFetch<ApiCapsule>(`/capsules/${encodeURIComponent(id)}/schedule`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function closeCapsule(id: string): Promise<ApiCapsule> {
  return apiFetch<ApiCapsule>(`/capsules/${encodeURIComponent(id)}/close`, {
    method: "POST",
  });
}

export function cancelCapsule(id: string): Promise<ApiCapsule> {
  return apiFetch<ApiCapsule>(`/capsules/${encodeURIComponent(id)}/cancel`, {
    method: "PATCH",
  });
}

export function deleteCapsule(id: string): Promise<{ message: string }> {
  return apiFetch<{ message: string }>(`/capsules/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
