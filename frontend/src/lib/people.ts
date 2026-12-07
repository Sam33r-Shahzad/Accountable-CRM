export type Person = { name: string; email: string };

export function shownName(person: Person | string | null | undefined): string {
  if (!person) return "Sample data";
  if (typeof person === "string") return person;
  return person.name || person.email;
}

export function shownBy(name: string | null): string {
  return name ? `By ${name}` : "Sample data";
}

export function authorRows(record: { created_by_name: string | null; updated_by_name: string | null }) {
  return { "Added by": shownName(record.created_by_name), "Last changed by": shownName(record.updated_by_name) };
}

export function initials({ name, email }: Person): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length ? [words[0], words.length > 1 ? words.at(-1)! : ""] : [email];
  return letters
    .map((word) => [...word][0] ?? "")
    .join("")
    .toUpperCase();
}
