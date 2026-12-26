import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import type { FormState } from "@/types";

/** Upload a CSV or paste rows copied from Excel. The columns expected are listed so the client can check their sheet. */
export default function ImportForm({ action, columns, what }: { action: (s: FormState, d: FormData) => Promise<FormState>; columns: string[]; what: string }) {
  return (
    <ActionForm action={action} submit={`Import ${what}`}>
      <div className="wide import-cols">
        <span>Columns, in this order if there is no heading row:</span>
        <ol>{columns.map((c, i) => <li key={i}>{c}</li>)}</ol>
      </div>
      <Field label="CSV file" hint="In Excel: File › Save As › CSV" wide><input name="file" type="file" accept=".csv,.txt,text/csv,text/plain" /></Field>
      <Field label="…or paste rows from Excel" hint="Select the rows (with the heading row if you have one), copy, and paste here." wide>
        <textarea name="pasted" rows={8} className="mono" placeholder={columns.join("\t")} />
      </Field>
      <p className="sub small wide">Rows already on file are skipped, so importing the same sheet twice is safe. Dates like 5/12/2024 are read month first.</p>
    </ActionForm>
  );
}
