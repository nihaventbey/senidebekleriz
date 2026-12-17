"use server";

import { requireAdmin } from "@/lib/auth/admin";
import * as discovery from "@/lib/discovery/service";
import type { DeleteDiscoveryFilter } from "@/lib/discovery/service";
import type { DiscoverySourceType } from "@/lib/discovery/types";

export async function runDiscoverySync() {
  await requireAdmin();
  return discovery.runDiscoverySync();
}

export async function rejectDiscovery(id: string) {
  await requireAdmin();
  return discovery.rejectDiscovery(id);
}

export async function updateDiscoveryCategory(id: string, nextCategory: string) {
  await requireAdmin();
  return discovery.updateDiscoveryCategory(id, nextCategory);
}

export async function importDiscoveryAsEvent(id: string) {
  await requireAdmin();
  return discovery.importDiscoveryAsEvent(id);
}

export async function importDiscoveryAsArticle(id: string) {
  await requireAdmin();
  return discovery.importDiscoveryAsArticle(id);
}

export async function importDiscoveryAsNews(id: string) {
  await requireAdmin();
  return discovery.importDiscoveryAsNews(id);
}

export async function bulkImportDiscovery(
  ids: string[],
  options?: { publish?: boolean }
) {
  await requireAdmin();
  return discovery.bulkImportDiscovery(ids, options);
}

export async function bulkRejectDiscovery(ids: string[]) {
  await requireAdmin();
  return discovery.bulkRejectDiscovery(ids);
}

export async function bulkDeleteDiscovery(ids: string[]) {
  await requireAdmin();
  return discovery.bulkDeleteDiscovery(ids);
}

export async function deleteAllDiscoveredContentByFilter(
  filter?: DeleteDiscoveryFilter
) {
  await requireAdmin();
  return discovery.deleteAllDiscoveredContentByFilter(filter);
}

export async function disaggregateDiscoveryBulletin(id: string) {
  await requireAdmin();
  return discovery.disaggregateDiscoveryBulletin(id);
}

export async function createDiscoverySource(input: {
  name: string;
  source_type: DiscoverySourceType;
  query_or_url: string;
  default_category?: string | null;
}) {
  await requireAdmin();
  return discovery.createDiscoverySource(input);
}

export async function toggleDiscoverySource(id: string, isActive: boolean) {
  await requireAdmin();
  return discovery.toggleDiscoverySource(id, isActive);
}

export async function updateDiscoverySourceCategory(
  id: string,
  defaultCategory: string | null
) {
  await requireAdmin();
  return discovery.updateDiscoverySourceCategory(id, defaultCategory);
}

export async function deleteDiscoverySource(id: string) {
  await requireAdmin();
  return discovery.deleteDiscoverySource(id);
}
