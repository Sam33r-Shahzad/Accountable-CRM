/** Someone who signs in. Supabase may have no name for them, only their email. */
export type Person = { name: string; email: string };

/** A person's name, else their email. Nobody means the sample data, which nobody added. */
export function shownName(person: Person | string | null | undefined): string {
  if (!person) return "Sample data";
  if (typeof person === "string") return person;
  return person.name || person.email;
}

/** Who added a timeline entry, as "By Pat Tester", or "Sample data" for an entry nobody added. */
export function shownBy(name: string | null): string {
  return name ? `By ${name}` : "Sample data";
}

/** The rows for a record's details that say who added it and who last changed it. */
export function authorRows(record: { created_by_name: string | null; updated_by_name: string | null }) {
  return { "Added by": shownName(record.created_by_name), "Last changed by": shownName(record.updated_by_name) };
}

/** The first letters of the name's first and last words, such as PN for Priya Nair, else the email's first letter. */
export function initials({ name, email }: Person): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length ? [words[0], words.length > 1 ? words.at(-1)! : ""] : [email];
  return letters
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
}
