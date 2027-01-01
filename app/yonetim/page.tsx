import { Metadata } from "next";
import { getAdminDashboardStats, getContentReadinessStats } from "@/lib/data/admin-stats";
import { getDiscoveredContent } from "@/lib/data/admin-discovery";
import { getAdminSubmissionSummaryCounts } from "@/lib/data/admin-submissions";
import { DashboardCockpit } from "@/components/admin/dashboard-cockpit";

export const metadata: Metadata = {
  title: "Yönetim Paneli",
};

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const [stats, readiness, pendingDiscoveries, submissionSummary] =
    await Promise.all([
      getAdminDashboardStats(),
      getContentReadinessStats(),
      getDiscoveredContent("pending_review"),
      getAdminSubmissionSummaryCounts(),
    ]);

  return (
    <DashboardCockpit
      stats={stats}
      readiness={readiness}
      pendingDiscoveries={pendingDiscoveries}
      submissionSummary={submissionSummary}
    />
  );
}
