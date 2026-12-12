import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router";

import { Confirm } from "../components/Confirm";
import { Field } from "../components/Field";
import { FormDialog } from "../components/FormDialog";
import { RecordPicker } from "../components/RecordPicker";
import { isOpen } from "../crm/deals";
import { useDeals } from "../crm/queries";
import { useCloseIfUnreadable } from "../lib/useCloseIfUnreadable";
import { acceptChanges } from "./status";

const CHOOSE_A_DEAL = "Choose an open deal";

export function NewQuoteDialog({ onClose }: { onClose: () => void }) {
  const deals = useDeals();
  useCloseIfUnreadable([deals], onClose);
  const navigate = useNavigate();
  const [deal, setDeal] = useState<number | null>(null);
  const [error, setError] = useState<string | undefined>();
  const options = (deals.data ?? [])
    .filter((row) => isOpen(row.stage))
    .map((row) => ({ id: row.id, name: row.name, hint: row.organization_name }));

  async function submit() {
    if (deal === null) setError(CHOOSE_A_DEAL);
    else navigate(`/quotes/new?deal=${deal}`);
  }

  return (
    <FormDialog title="New quote" submitLabel="Continue" onClose={onClose} onSubmit={submit}>
      <Field label="Deal" htmlFor="new-quote-deal" error={error}>
        <RecordPicker
          id="new-quote-deal"
          label="Deal"
          noun="open deal"
          value={deal}
          options={options}
          invalid={!!error}
          onChange={(chosen) => {
            setDeal(chosen);
            setError(undefined);
          }}
        />
      </Field>
    </FormDialog>
  );
}

type AskFirst = {
  number: string;
  pending?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
};

export function SendDialog({ number, pending, ...actions }: AskFirst) {
  return (
    <Confirm
      {...actions}
      tone="primary"
      title={`Mark ${number} as sent?`}
      message="It can't be changed after this. To change it later, copy it to a new draft."
      confirmLabel="Mark as sent"
      disabled={pending}
    />
  );
}

type AcceptProps = AskFirst & {
  deal: string;
  subtotalCents: number;
  declining: string[] | null;
  readFailed: boolean;
  onRetry: () => void;
};

export function AcceptDialog({
  number,
  deal,
  subtotalCents,
  declining,
  readFailed,
  onRetry,
  pending,
  ...actions
}: AcceptProps) {
  let message: ReactNode = "Checking this deal's other quotes…";
  if (declining) message = acceptChanges(deal, subtotalCents, declining);
  else if (readFailed) {
    message = (
      <>
        Couldn&apos;t check this deal&apos;s other quotes, so it can&apos;t be accepted right now.{" "}
        <button type="button" className="link" onClick={onRetry}>
          Try again
        </button>
      </>
    );
  }
  return (
    <Confirm
      {...actions}
      tone="primary"
      title={`Accept ${number}?`}
      message={message}
      confirmLabel="Accept quote"
      disabled={pending || declining === null}
    />
  );
}

export function DeclineDialog({ number, pending, ...actions }: AskFirst) {
  return (
    <Confirm
      {...actions}
      tone="primary"
      title={`Decline ${number}?`}
      message="This can't be undone."
      confirmLabel="Decline quote"
      disabled={pending}
    />
  );
}
