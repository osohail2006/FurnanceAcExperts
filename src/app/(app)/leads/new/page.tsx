import LeadForm from "@/components/leads/LeadForm";
import PageHeader from "@/components/layout/PageHeader";
import { today } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { listLeads } from "@/server/data/leads";

export default async function NewLeadPage({ searchParams }: { searchParams: { phone?: string; name?: string } }) {
  await requirePage("records");
  const sources = Array.from(new Set((await listLeads()).map((l) => l.source).filter(Boolean)));
  return (
    <>
      <PageHeader crumbs={[{ label: "Calls & leads", href: "/leads" }, { label: "New call" }]} title="New call" subtitle="Fill it in while you are on the phone." />
      <LeadForm today={today()} sources={sources} from={searchParams.phone || searchParams.name ? { phone: String(searchParams.phone ?? "").slice(0, 40), name: String(searchParams.name ?? "").slice(0, 200) } : undefined} />
    </>
  );
}
