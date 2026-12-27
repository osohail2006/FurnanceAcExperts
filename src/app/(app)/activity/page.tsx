import PageHeader from "@/components/layout/PageHeader";
import ActivityFeed from "@/components/overview/ActivityFeed";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { listActivity } from "@/server/data/activity";

export default async function ActivityPage() {
  const user = await requirePage("records");
  const withMoney = can(user.role, "finance");
  const items = await listActivity(300, withMoney);
  return (
    <>
      <PageHeader back={{ href: "/", label: "Overview" }} eyebrow="ACTIVITY" title="Everything that happened" subtitle="Who added, changed or deleted what, newest first." />
      <div className="narrow"><ActivityFeed items={items} withMoney={withMoney} serverNow={Date.now()} full /></div>
    </>
  );
}
