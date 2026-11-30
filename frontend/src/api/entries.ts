import { apiFetch } from "./client";
import type { Paginated } from "./types";

export type ApiEntry = {
  id: string;
  text: string;
  capsuleId: string;
  author: {
    id: string;
    username: string | null;
    name: string;
  };
  createdAt: string;
  updatedAt: string;
};

type ListEntriesOptions = {
  page: number;
  limit: number;
};

function entriesPath(capsuleId: string): string {
  return `/capsules/${encodeURIComponent(capsuleId)}/entries`;
}

export function listEntries(
  capsuleId: string,
  { page, limit }: ListEntriesOptions,
): Promise<Paginated<ApiEntry>> {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  return apiFetch<Paginated<ApiEntry>>(`${entriesPath(capsuleId)}?${query.toString()}`);
}

export function createEntry(capsuleId: string, text: string): Promise<ApiEntry> {
  return apiFetch<ApiEntry>(entriesPath(capsuleId), {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export function updateEntry(capsuleId: string, entryId: string, text: string): Promise<ApiEntry> {
  return apiFetch<ApiEntry>(`${entriesPath(capsuleId)}/${encodeURIComponent(entryId)}`, {
    method: "PATCH",
    body: JSON.stringify({ text }),
  });
}

export function deleteEntry(
  capsuleId: string,
  entryId: string,
): Promise<{ id: string; deleted: true }> {
  return apiFetch<{ id: string; deleted: true }>(
    `${entriesPath(capsuleId)}/${encodeURIComponent(entryId)}`,
    { method: "DELETE" },
  );
}
