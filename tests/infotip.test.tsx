// @vitest-environment jsdom
// The info tip: the button's description is the tip's own text.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { InfoTip } from "../src/components/overview/ui";

afterEach(cleanup);

test("open, the button is described by the tip's text, not by the card's label", () => {
  render(<InfoTip label="The safe-harbor rule">Pay at least last year&apos;s tax.</InfoTip>);
  const button = screen.getByRole("button", { name: "The safe-harbor rule" });
  fireEvent.click(button);
  // The description comes from the element aria-describedby names: its
  // text, unless it carries an aria-label, which would win.
  const described = document.getElementById(button.getAttribute("aria-describedby") ?? "");
  expect(described?.hasAttribute("aria-label")).toBe(false);
  expect(described?.textContent).toBe("Pay at least last year's tax.");
  expect(screen.getByRole("group", { name: "The safe-harbor rule" })).toBeTruthy();
});
