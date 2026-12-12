import type { ComponentType } from "react";

import type { InvoiceDesign } from "./settings";

export type SampleLook = {
  design: InvoiceDesign;
  accent: string;
  logo: { url: string; width: number; height: number } | null;
  company: { name: string; address: string; email: string; phone: string };
  taxLabel: string;
  taxRate: string;
  invoicePrefix: string;
  paymentTermsDays: number;
};

export type DocumentPreview = ComponentType<{ look: SampleLook }>;
