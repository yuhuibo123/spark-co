import { apiClient } from "./apiClient";
import type { DraftItem, ProfileSection } from "../types";

export function getDrafts() {
  return apiClient<DraftItem[]>("/api/drafts");
}

export function getProfileSections() {
  return apiClient<ProfileSection[]>("/api/profile");
}
