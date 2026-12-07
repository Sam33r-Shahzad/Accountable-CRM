import { expect, test } from "vitest";
import { authorRows, initials, shownBy, shownName } from "./people";

test("a person shows as their name, else their email, and nobody as the sample data", () => {
  expect(shownName({ name: "Priya Nair", email: "priya@example.test" })).toBe("Priya Nair");
  expect(shownName({ name: "", email: "lee@example.test" })).toBe("lee@example.test");
  expect(shownName("Pat Tester")).toBe("Pat Tester");
  expect(shownName(null)).toBe("Sample data");
  expect(shownName(undefined)).toBe("Sample data");
});

test("a timeline entry says who added it", () => {
  expect(shownBy("Pat Tester")).toBe("By Pat Tester");
  expect(shownBy(null)).toBe("Sample data");
});

test("initials are the first letters of the first and last words, else of the email", () => {
  expect(initials({ name: "Priya Nair", email: "" })).toBe("PN");
  expect(initials({ name: "  mei lin chen ", email: "" })).toBe("MC");
  expect(initials({ name: "Cher", email: "" })).toBe("C");
  expect(initials({ name: "Émile Zola", email: "" })).toBe("ÉZ");
  expect(initials({ name: "", email: "lee@example.test" })).toBe("L");
  expect(initials({ name: "", email: "" })).toBe("");
});

test("a record's details say who added and last changed it", () => {
  expect(authorRows({ created_by_name: "Pat Tester", updated_by_name: "lee@example.test" })).toEqual({
    "Added by": "Pat Tester",
    "Last changed by": "lee@example.test",
  });
  expect(authorRows({ created_by_name: null, updated_by_name: null })).toEqual({
    "Added by": "Sample data",
    "Last changed by": "Sample data",
  });
});
