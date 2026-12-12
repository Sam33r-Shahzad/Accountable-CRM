import type { MenuGroup } from "../components/UserMenu";

export const ACCOUNTING_LINKS: MenuGroup = {
  label: "Accounting",
  links: [
    { label: "Profit and loss", to: "/accounting/profit-and-loss" },
    { label: "Balance sheet", to: "/accounting/balance-sheet" },
    { label: "Journal", to: "/accounting/journal" },
    { label: "Aged balances", to: "/accounting/aged-balances" },
  ],
};

export function ledgerPath(key: string): string {
  return `/accounting/accounts/${key}`;
}
