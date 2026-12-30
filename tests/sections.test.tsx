// @vitest-environment jsdom
// The income sections: the rule catalog and its tip, and the Wages, Trading,
// Small business and Rental screens against the demo's estimate and edited
// copies of it. Every figure is the demo's, which is invented.
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { RuleTip } from "../src/components/RuleTip";
import { DEMO_AS_OF, demoFiles } from "../src/demo";
import { loadEngine } from "../src/engine/engine";
import { computeEstimate } from "../src/estimate/compute";
import { BUSINESS_RULES, RULES } from "../src/rules/catalog";
import { Business } from "../src/screens/Business";
import { due1099B, Gains, StillEstimated } from "../src/screens/Gains";
import { kindsOf } from "../src/screens/Income";
import { Rental } from "../src/screens/Rental";
import { employersIn, Wages, wagesSource } from "../src/screens/Wages";
import type { Estimate, FigureTrail } from "../src/types";

let est: Estimate;
beforeAll(async () => {
  const r = computeEstimate(await loadEngine(), demoFiles, { asOf: DEMO_AS_OF });
  if (r.kind !== "ok") throw new Error("the demo did not compute");
  est = r.est;
});
beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const ok = (e: Estimate) => ({ kind: "ok" as const, est: e, year: e.tax_year });
const open = (name: string) => {
  const button = screen.getAllByRole("button", { name })[0]!;
  fireEvent.click(button);
  return screen.getAllByRole("group", { name })[0]!;
};

describe("the rule catalog", () => {
  test("every rule says what it is and cites a statute, regulation or IRS form, each with a link", () => {
    for (const rule of Object.values(RULES)) {
      expect(rule.what.length, rule.id).toBeGreaterThan(40);
      expect(rule.cites.length, rule.id).toBeGreaterThan(0);
      for (const c of rule.cites) {
        expect(c.text).toMatch(/^(IRC §|Treas\. Reg\. §|Form |Schedule |Publication )/);
        expect(c.url).toMatch(/^https:\/\/www\.(law\.cornell\.edu\/(uscode\/text\/26|cfr\/text\/26)|irs\.gov\/forms-pubs\/about-)/);
      }
    }
  });

  test("a statute's link names its section", () => {
    for (const rule of Object.values(RULES)) {
      for (const c of rule.cites.filter((x) => x.text.startsWith("IRC §"))) {
        const section = /IRC § (\w+)/.exec(c.text)![1];
        expect(c.url).toBe(`https://www.law.cornell.edu/uscode/text/26/${section}`);
      }
    }
  });

  test("the business rules are the ones the Schedule C engine is asked for", () => {
    expect(BUSINESS_RULES.map((id) => RULES[id].id)).toEqual([
      "schedule-c",
      "startup-costs",
      "placed-in-service",
      "section-179",
      "bonus-depreciation",
      "de-minimis",
      "business-use",
      "se-tax",
      "qbi",
    ]);
  });
});

describe("the rule tip", () => {
  test("says what the rule is, why the figure is what it is, where it came from and the citation", () => {
    const trail: FigureTrail = { kind: "pulled", provider: "insp", as_of: "2026-12-01" };
    render(
      <RuleTip
        rule={RULES.wages}
        why="$1,000 across all W-2s."
        paths={["wages"]}
        trails={{ provenance: { wages: trail } }}
      />,
    );
    const tip = open("About Wages (W-2 box 1)");
    expect(tip.textContent).toContain("What it is");
    expect(tip.textContent).toContain(RULES.wages.what);
    expect(tip.textContent).toContain("$1,000 across all W-2s.");
    expect(tip.textContent).toContain("machine: insp as of 2026-12-01");
    const link = within(tip).getByRole("link", { name: "IRC § 61(a)(1)" });
    expect(link.getAttribute("href")).toBe("https://www.law.cornell.edu/uscode/text/26/61");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  test("leaves out the parts it has nothing for", () => {
    render(<RuleTip rule={RULES.qbi} />);
    const tip = open("About Qualified business income deduction");
    expect(tip.textContent).not.toContain("This figure");
    expect(tip.textContent).not.toContain("Where it came from");
  });
});

describe("the kinds of income", () => {
  test("lead the Income screen: wages, trading, business and rental, each a section", () => {
    expect(kindsOf(est).map((k) => [k.id, k.name, k.value])).toEqual([
      ["wages", "Wages", "$180,000"],
      ["gains", "Trading", "$14,000"],
      ["business", "Small business", "—"],
      ["rental", "Rental", "-$500"],
    ]);
    expect(kindsOf(est)[1]!.hint).toBe("Estimated until the 1099-Bs arrive");
    expect(kindsOf({ ...est, as_of: "2027-02-15" })[1]!.hint).toBe("Check against the 1099-Bs");
  });
});

describe("wages", () => {
  test("the employers come from the registry", () => {
    expect(employersIn(demoFiles["entities.json"])).toEqual([{ name: "Example Employer Inc. (invented)", status: "active" }]);
    expect(employersIn("not json")).toEqual([]);
    expect(employersIn(undefined)).toEqual([]);
  });

  test("a figure from a W-2 is certain; one from paystubs is projected until the W-2 arrives", () => {
    const entry = { value: "1000", source: { kind: "doc", ref: "W-2 2026" }, rationale: "box 1", recorded_on: "2027-01-31" };
    expect(wagesSource({ kind: "sourced", ...entry } as FigureTrail).fromW2).toBe(true);
    const pulled = wagesSource({ kind: "pulled", provider: "insp", as_of: "2026-12-01" });
    expect(pulled.fromW2).toBe(false);
    expect(pulled.text).toMatch(/^From paystubs \(insp, as of 2026-12-01\), projected to the year end/);
    expect(wagesSource(undefined).text).toMatch(/^Entered in the scenario/);
  });

  test("the screen shows the employer, the pay and the withholding, each with its rule", () => {
    render(<Wages estimate={ok(est)} entitiesText={demoFiles["entities.json"]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Wages" })).toBeTruthy();
    expect(screen.getByText("Example Employer Inc. (invented)")).toBeTruthy();
    expect(screen.getByText("Federal tax withheld for the year")).toBeTruthy();
    const tip = open("About Federal income tax withheld (W-2 box 2)");
    expect(tip.textContent).toContain("$20,000 withheld through Dec 14, 2026, and $2,000 more planned by the year end.");
    expect(screen.getByTestId("wages-source").textContent).toMatch(/^Entered in the scenario/);
  });
});

describe("trading", () => {
  test("the 1099-Bs are due February 15 of the next year", () => {
    expect(due1099B(2026)).toBe("2027-02-15");
  });

  test("until then the figures say they are estimated, and name what is not settled", () => {
    const unsettled = { ...est, realized: { ...est.realized!, unmatched_closes: 2 } };
    render(<StillEstimated est={unsettled} />);
    const note = screen.getByTestId("trading-estimated");
    expect(note.textContent).toContain("Estimated until the 1099-Bs arrive");
    expect(note.textContent).toContain("Form 1099-B by Feb 15, 2027");
    expect(within(note).getByRole("list", { name: "Not settled yet" }).textContent).toContain("2 sales with no purchase found");
    cleanup();
    render(<StillEstimated est={{ ...est, as_of: "2027-02-20" }} />);
    expect(screen.getByTestId("trading-estimated").textContent).toContain("Check these against the 1099-Bs");
  });

  test("each brokerage, the wash sale, the split and the carryover, each with its rule", () => {
    render(<Gains estimate={ok(est)} />);
    expect(screen.getByRole("heading", { level: 1, name: "Trading" })).toBeTruthy();
    const sample = screen.getByRole("list", { name: "Sample Brokerage (invented): gains" });
    expect(within(sample).getByText("Loss disallowed by wash sales")).toBeTruthy();
    // A term with no sales is left out.
    const example = screen.getByRole("list", { name: "Example Brokerage (invented): gains" });
    expect(within(example).queryByText("Long-term")).toBeNull();
    expect(screen.getByText("SAMPLE, 2-for-1")).toBeTruthy();
    const split = open("About Stock splits");
    expect(split.textContent).toContain("SAMPLE split 2-for-1 on Jul 1, 2026: 100 shares became 200");
    expect(screen.getByText("Short-term, carried in")).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Gains by month" })).toHaveLength(1);
  });
});

describe("small business", () => {
  test("until the engine sends a business, it says so and lists the rules it will apply", () => {
    render(<Business estimate={ok(est)} />);
    expect(screen.getByTestId("business-waiting").textContent).toMatch(/^Not in the estimate yet/);
    const rules = screen.getByRole("list", { name: "Schedule C rules" });
    expect(within(rules).getAllByRole("listitem")).toHaveLength(BUSINESS_RULES.length);
    expect(open("About Start-up costs").textContent).toContain("IRC § 195(b)");
  });

  test("a business the engine sends shows its figures and its rules in the engine's own words", () => {
    const withBusiness: Estimate = {
      ...est,
      business: [
        {
          name: "Demo Studio (invented)",
          net_profit: { amount: "10000.00" },
          se_tax: { amount: "1400.00" },
          rules: [
            {
              id: "startup-costs",
              title: "Start-up costs",
              explanation: "Invented explanation from the engine.",
              citation: "IRC § 195(b)",
              amount: { amount: "5000.00" },
            },
          ],
        },
      ],
    };
    render(<Business estimate={ok(withBusiness)} />);
    expect(screen.queryByTestId("business-waiting")).toBeNull();
    expect(screen.getByRole("heading", { name: "Demo Studio (invented)" })).toBeTruthy();
    expect(screen.getByText("$10,000")).toBeTruthy();
    const tip = open("About Start-up costs");
    expect(tip.textContent).toContain("Invented explanation from the engine.");
    expect(tip.textContent).toContain("IRC § 195(b)");
  });
});

describe("rental", () => {
  test("the Schedule E result and the passive limit, with why the loss is suspended", () => {
    render(<Rental estimate={ok(est)} />);
    expect(screen.getByRole("heading", { level: 1, name: "Rental" })).toBeTruthy();
    expect(screen.getByText("Suspended, carried to next year")).toBeTruthy();
    const tip = open("About Passive activity loss limit");
    expect(tip.textContent).toContain("Income for the allowance is $198,000, so the allowance is $0.");
  });

  test("no rental, no figures", () => {
    const none = { ...est, income: { ...est.income, schedule_e_net: { amount: "0.00" }, passive: undefined } };
    render(<Rental estimate={ok(none)} />);
    expect(screen.getByText("No rental in 2026")).toBeTruthy();
  });
});
