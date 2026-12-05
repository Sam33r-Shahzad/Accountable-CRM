// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigationType } from "react-router";
import { expect, test } from "vitest";
import { useLeave } from "./leave";

test("leaving a deleted record goes to the list in its place", () => {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(MemoryRouter, { initialEntries: ["/deals", "/deals/7"] }, children);
  const { result } = renderHook(() => ({ leave: useLeave("/deals"), location: useLocation(), how: useNavigationType() }), { wrapper });

  act(() => result.current.leave());
  expect(result.current.location.pathname).toBe("/deals");
  // Replaced, so Back doesn't return to the deleted record.
  expect(result.current.how).toBe("REPLACE");
});
