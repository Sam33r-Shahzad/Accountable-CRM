import fonts from "../../../shared/document-fonts.json";


const SHOWN = new Set([...fonts.characters, "\n"]);

export function unprintable(text: string | null | undefined): string[] {
  const found: string[] = [];
  for (const character of text ?? "") {
    if (!SHOWN.has(character) && !found.includes(character)) found.push(character);
  }
  return found;
}

function nameOf(character: string): string {
  if (character === "\t") return "a tab";
  if (/^\p{Z}$/u.test(character)) return "an unusual space";
  if (/^\p{C}$/u.test(character)) return "an invisible character";
  return `"${character}"`;
}

export function named(characters: string[]): string {
  const names = [...new Set(characters.map(nameOf))];
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export function fieldMessage(characters: string[]): string {
  return `Invoices can't show ${named(characters)}. Take ${characters.length === 1 ? "it" : "them"} out to save`;
}

export function lineNameMessage(characters: string[]): string {
  return `Invoices can't show ${named(characters)}. Remove this line, rename the product and add it again`;
}

export function companyMessage(field: string, characters: string[]): string {
  return `The ${field} in Company settings has ${named(characters)}, which invoices can't show. Change it there before issuing.`;
}
