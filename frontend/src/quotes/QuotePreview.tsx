import { useMemo } from "react";

import { DocumentDrawing } from "../company/DocumentDrawing";
import type { DocumentLook, DocumentValues } from "../company/layout";
import type { Company, PreparedFor } from "./queries";

export type QuoteLook = DocumentLook & { logoUrl: string | null };

export type PreviewLine = { name: string; description: string | null; quantity: number; unit_price_cents: number };

export type PreviewFigures = { subtotal_cents: number; tax_cents: number; total_cents: number };

type Props = {
  look: QuoteLook;
  number: string | null;
  draft: boolean;
  quoteDate: string;
  validUntil: string;
  company: Company;
  preparedFor: PreparedFor;
  taxLabel: string | null;
  taxRate: string;
  lines: PreviewLine[];
  figures: PreviewFigures;
};

export function recipient(preparedFor: PreparedFor): string | null {
  const parts = [preparedFor.organization, preparedFor.contact, preparedFor.email];
  return parts.filter(Boolean).join("\n") || null;
}

export function QuotePreview({
  look,
  number,
  draft,
  quoteDate,
  validUntil,
  company,
  preparedFor,
  taxLabel,
  taxRate,
  lines,
  figures,
}: Props) {
  const { logoUrl, ...chosen } = look;
  const { subtotal_cents, tax_cents, total_cents } = figures;
  const values = useMemo<DocumentValues>(
    () => ({
      kind: "quote",
      design: chosen.design,
      accent: chosen.accent,
      logo: chosen.logo,
      company,
      number,
      date: quoteDate,
      end_date: validUntil,
      recipient: recipient(preparedFor),
      lines,
      subtotal_cents,
      tax_cents,
      total_cents,
      paid_cents: 0,
      tax_label: taxLabel,
      tax_rate: taxRate,
      mark: draft ? "draft" : null,
    }),
    [
      chosen.design,
      chosen.accent,
      chosen.logo,
      company,
      number,
      quoteDate,
      validUntil,
      preparedFor,
      lines,
      subtotal_cents,
      tax_cents,
      total_cents,
      taxLabel,
      taxRate,
      draft,
    ],
  );
  return (
    <article aria-label="Preview">
      <DocumentDrawing values={values} logoUrl={logoUrl} />
    </article>
  );
}
