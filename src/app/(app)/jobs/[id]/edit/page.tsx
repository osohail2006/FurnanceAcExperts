import { notFound, redirect } from "next/navigation";
import JobForm from "@/components/jobs/JobForm";
import { jobFormOptions } from "@/components/jobs/jobFormOptions";
import PageHeader from "@/components/layout/PageHeader";
import { can } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { getJobInvoice } from "@/server/data/invoices";
import { getJob } from "@/server/data/jobs";

export default async function EditJobPage({ params }: { params: { id: string } }) {
  const user = await requirePage("records");
  const job = await getJob(params.id);
  if (!job) notFound();
  if (await getJobInvoice(job.id)) redirect(`/jobs/${job.id}`);
  return (
    <>
      <PageHeader crumbs={[{ label: "Jobs", href: "/jobs" }, { label: job.id, href: `/jobs/${job.id}` }, { label: "Edit" }]} title={`Edit ${job.id}`} subtitle="Update this service record." />
      <JobForm {...await jobFormOptions(job, can(user.role, "finance"))} values={job} />
    </>
  );
}
