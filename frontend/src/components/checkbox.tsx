import type { ComponentProps } from "react";

const TICK =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%23073B4C' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m5 10.5 3.5 3.5L15 7'/%3E%3C/svg%3E\")";

export const Checkbox = (props: ComponentProps<"input">) => (
  <input
    type="checkbox"
    style={{ backgroundImage: props.checked ? TICK : undefined }}
    className="size-5 shrink-0 cursor-pointer appearance-none rounded-md bg-white inset-ring-[1.5px] inset-ring-input checked:bg-sea-green checked:inset-ring-0 hover:bg-sea-green"
    {...props}
  />
);
