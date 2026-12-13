import type { Pending } from "./queries";

type Props = { pending: Pending; deciding: boolean; onDecide: (confirmed: boolean) => void };

/** A change the Copilot asks to make, which happens only once Confirm is pressed (I15 to I17). */
export function ConfirmCard({ pending, deciding, onDecide }: Props) {
  return (
    <section aria-label={pending.label} className="mt-1 mb-2 rounded-card bg-page p-3.5 text-[14px] leading-5 text-ink">
      <p className="font-semibold break-words">{pending.summary}</p>
      {pending.fields.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {pending.fields.map((field) => (
            <div key={field.name} className="contents">
              <dt className="text-muted">{field.name}</dt>
              <dd className="break-words">
                {field.now !== null && (
                  <>
                    <del className="text-muted">{field.now}</del>{" "}
                  </>
                )}
                <span>{field.after}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-primary" disabled={deciding} onClick={() => onDecide(true)}>
          Confirm
        </button>
        <button type="button" className="btn btn-secondary" disabled={deciding} onClick={() => onDecide(false)}>
          Cancel
        </button>
      </div>
    </section>
  );
}
