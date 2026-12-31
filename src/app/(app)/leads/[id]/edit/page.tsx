import { notFound } from "next/navigation";
import LeadForm from "@/components/leads/LeadForm";
import PageHeader from "@/components/layout/PageHeader";
import { today } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getLead } from "@/server/data/leads";

export default async function EditLeadPage({ params }: { params: { id: string } }) {
  await requirePage("records");
  const lead = await getLead(params.id);
  if (!lead) notFound();
  const who = lead.name || lead.phone;
  return (
    <>
      <PageHeader crumbs={[{ label: "Calls & leads", href: "/leads" }, { label: who, href: `/leads/${lead.id}` }, { label: "Edit" }]} title={`Edit ${who}`} subtitle="Update what you know about this call." />
      <LeadForm today={today()} lead={lead} />
    </>
  );
}
