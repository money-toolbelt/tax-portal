// @vitest-environment jsdom
// The Estimate view against the engine's DTO for the demo household
// (tests/fixtures/estimate/demo-2026.json: invented data, as tax-engine
// computes it).
import { cleanup, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, test } from "vitest";
import { EstimateView } from "../src/components/EstimateView";
import { demoFiles } from "../src/demo";
import { engineFrom, type EngineExports } from "../src/engine/engine";

const DTO = readFileSync("tests/fixtures/estimate/demo-2026.json", "utf8");
const seen: unknown[][] = [];
const engine = engineFrom({
  version: () => "0.0.0-test",
  param_years: () => [2026],
  params: () => "{}",
  estimate: (...args) => {
    seen.push(args);
    return DTO;
  },
} satisfies EngineExports);

afterEach(cleanup);

describe("the Estimate view", () => {
  test("shows the obligation tiles from the DTO", () => {
    render(<EstimateView engine={engine} files={demoFiles} />);
    const tiles = screen.getByText("Projected tax").closest(".tiles") as HTMLElement;
    expect(within(tiles).getByText("$20,660")).toBeTruthy();
    expect(within(tiles).getByText("Projected refund")).toBeTruthy();
    expect(within(tiles).getByText("$3,340")).toBeTruthy();
    expect(within(tiles).getByText("covered")).toBeTruthy();
  });

  test("asks the engine for the newest scenario's year, with the files as one JSON object", () => {
    render(<EstimateView engine={engine} files={demoFiles} />);
    const [files, year, asOf] = seen.at(-1) as [string, number, string];
    expect(JSON.parse(files)).toEqual(demoFiles);
    expect(year).toBe(2026);
    expect(asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test("shows the panels the DTO carries", () => {
    render(<EstimateView engine={engine} files={demoFiles} />);
    expect(screen.getByText("Income by source (projected)")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Safe harbor" })).toBeTruthy();
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(
      expect.arrayContaining(["Estimate", "Safe harbor"]),
    );
    // The scenario's inputs fold away under the estimate.
    expect(screen.getByText("Scenario inputs, 2026").tagName).toBe("SUMMARY");
  });

  test("the engine's warnings are shown as it wrote them", () => {
    render(<EstimateView engine={engine} files={demoFiles} />);
    const dto = JSON.parse(DTO) as { warnings: { message: string }[] };
    const first = dto.warnings[0]?.message as string;
    expect(screen.getByText(first)).toBeTruthy();
  });
});
