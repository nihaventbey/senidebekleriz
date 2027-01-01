import type { Metadata } from "next";
import { ImportQueuePageClient } from "@/components/admin/import-queue-board";

export const metadata: Metadata = {
  title: "İçerik Kuyruğu",
};

export const dynamic = "force-dynamic";

export default function AdminImportQueuePage() {
  return <ImportQueuePageClient />;
}
