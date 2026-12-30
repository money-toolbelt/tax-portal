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
import { StillEstimated } from "../src/components/trading/StillEstimated";
import { rentalPaths } from "../src/estimate/paths";
import { fromW2 } from "../src/estimate/provenance";
import { employersOf, entitiesIn } from "../src/estimate/registry";
import {
  bookWashTotal,
  due1099B,
  distinctNames,
  earnerLabel,
  passiveWhy,
  rentalExpenses,
  splitSharesAfter,
  splitWhy,
  stillEstimated,
  wageLineName,
  wageLineTitle,
  wageLineWhy,
  wagesSource,
  washWhy,
} from "../src/rules/why";
import { assetRule, scheduleCLine, ssWagesAssumedNote } from "../src/rules/business";
import { Gains } from "../src/screens/Gains";
import { kindsOf } from "../src/screens/Income";
import { Rental } from "../src/screens/Rental";
import { Wages } from "../src/screens/Wages";
import type { Estimate, FigureTrail, RealizedBook, RealizedSplit, WageLine } from "../src/types";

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
const open = (name: string, nth = 0) => {
  const button = screen.getAllByRole("button", { name }).at(nth)!;
  fireEvent.click(button);
  return screen.getAllByRole("group", { name }).at(nth)!;
};

describe("the rule catalog", () => {
  test("every rule says what it is and cites a statute, regulation or IRS form, each with a link", () => {
    for (const [id, rule] of Object.entries(RULES)) {
      expect(rule.what.length, id).toBeGreaterThan(40);
      expect(rule.cites.length, id).toBeGreaterThan(0);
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
    expect(BUSINESS_RULES).toEqual([
      "scheduleC",
      "startupCosts",
      "placedInService",
      "section179",
      "bonusDepreciation",
      "deMinimis",
      "businessUse",
      "seTax",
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
      ["business", "Small business", "$7,300"],
      ["rental", "Rental", "-$500"],
    ]);
    expect(kindsOf(est)[1]!.hint).toBe("Estimated until the 1099-Bs arrive");
    expect(kindsOf(est)[2]!.hint).toBe("Schedule C, 2 businesses");
    expect(kindsOf({ ...est, business: undefined })[2]).toMatchObject({
      value: "—",
      hint: "Schedule C: not in the estimate yet",
    });
    expect(kindsOf({ ...est, as_of: "2027-02-15" })[1]!.hint).toBe("Check against the 1099-Bs");
  });
});

describe("wages", () => {
  test("box 3 per earner: the demo's recorded figure, with its rule", () => {
    render(<Wages estimate={ok(est)} employers={[]} />);
    const card = screen.getByTestId("ss-wages");
    const rows = within(card).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toContain("Recorded");
    expect(rows[0]!.textContent).toContain("$180,000");
    const tip = open("About Social Security wages (W-2 boxes 3 and 7)");
    expect(tip.textContent).toContain("$180,000 recorded across every W-2, as social_security_wages.");
    expect(within(tip).getByRole("link", { name: "Form W-2" }).getAttribute("href")).toBe(
      "https://www.irs.gov/forms-pubs/about-form-w-2",
    );
  });

  test("box 3 not recorded reads as such, never as $0; each spouse is named on a joint return", () => {
    const social_security_wages = [
      { earner: null, social_security_wages: null, recorded: false, path: "social_security_wages" },
      {
        earner: "spouse" as const,
        social_security_wages: { amount: "38200.00", currency: "USD" },
        recorded: true,
        path: "spouse_social_security_wages",
      },
    ];
    render(<Wages estimate={ok({ ...est, income: { ...est.income!, social_security_wages } })} employers={[]} />);
    const rows = within(screen.getByTestId("ss-wages")).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows[0]).toContain("Taxpayer");
    expect(rows[0]).toContain("Not recorded");
    expect(rows[0]).not.toContain("$0");
    expect(rows[1]).toContain("Spouse");
    expect(rows[1]).toContain("$38,200");
    expect(open("About Social Security wages (W-2 boxes 3 and 7), Taxpayer").textContent).toContain(
      "Not recorded. Enter boxes 3 and 7 of every W-2, summed, as social_security_wages",
    );
  });

  test("an engine without box 3 shows no card", () => {
    render(<Wages estimate={ok({ ...est, income: { ...est.income!, social_security_wages: undefined } })} employers={[]} />);
    expect(screen.queryByTestId("ss-wages")).toBeNull();
  });

  const files = (text?: string): Record<string, string> => (text === undefined ? {} : { "entities.json": text });
  test.each([
    ["the demo registry", demoFiles["entities.json"], [{ name: "Example Employer Inc. (invented)", status: "active" }]],
    ["no registry", undefined, []],
    ["a registry that does not read", "not json", []],
    ["a registry with no entities list", "{}", []],
    [
      "brokerages, a nameless employer and a closed one",
      JSON.stringify({
        entities: [
          { kind: "brokerage", name: "Sample Brokerage (invented)" },
          { kind: "employer" },
          { kind: "employer", name: "Former Employer (invented)", status: "closed" },
        ],
      }),
      [{ name: "Former Employer (invented)", status: "closed" }],
    ],
  ])("the employers come from the registry: %s", (_, text, want) => {
    expect(employersOf(entitiesIn(files(text)))).toEqual(want);
  });

  const ledger = (kind: string, ref: string) => ({
    value: "1000",
    source: { kind, ref },
    rationale: "box 1",
    recorded_on: "2027-01-31",
  });
  test.each([
    ["a W-2 filed in the data root", { kind: "sourced", ...ledger("document", "2026/Income/W-2 Example Employer.pdf") }, true],
    ["a W2 without the hyphen", { kind: "sourced", ...ledger("document", "2026/W2_example.pdf") }, true],
    ["a stale entry the file moved past", { kind: "sourced-stale", live_value: "900", ...ledger("document", "2026/W-2.pdf") }, false],
    ["a paystub document", { kind: "sourced", ...ledger("document", "2026/Income/paystub-2026-12.pdf") }, false],
    ["a document only mentioning W-2 inside a word", { kind: "sourced", ...ledger("document", "2026/NW-25 summary.pdf") }, false],
    ["the owner's word", { kind: "sourced", ...ledger("owner", "W-2 per the owner") }, false],
    ["a CLI pull", { kind: "sourced", ...ledger("cli", "insp w2") }, false],
    ["a machine stamp", { kind: "pulled", provider: "insp", as_of: "2026-12-01" }, false],
    ["no trail", undefined, false],
  ])("a figure is the W-2's own only from a W-2 document: %s", (_, trail, want) => {
    expect(fromW2(trail as FigureTrail | undefined)).toBe(want);
    expect(wagesSource(trail as FigureTrail | undefined).fromW2).toBe(want);
  });

  test("a figure from paystubs is projected until the W-2 arrives; otherwise it is the scenario's", () => {
    const pulled = wagesSource({ kind: "pulled", provider: "insp", as_of: "2026-12-01" });
    expect(pulled.text).toMatch(/^From paystubs \(insp, as of 2026-12-01\), projected to the year end/);
    expect(wagesSource({ kind: "pulled" }).text).toMatch(/^From paystubs \(the payroll feed, as of the last pull\)/);
    expect(wagesSource(undefined).text).toMatch(/^Entered in the scenario/);
  });

  const line = (over: Partial<WageLine>): WageLine => ({
    id: "wages.payroll",
    earner: null,
    source: "payroll",
    employer: null,
    entity_id: null,
    wages: { amount: "1000.00" },
    federal_withholding: { amount: "100.00" },
    wages_path: "wages",
    withholding_path: "federal_withholding_ytd",
    ...over,
  });
  test.each([
    ["a named payroll line", line({ employer: "Demo Employer (invented)" }), "Demo Employer (invented)", /is named because the payroll feed/],
    ["a payroll line no entity links", line({}), "Employer not named", /^No employer is named/],
    ["a hand-entered line", line({ source: "unlinked" }), "Another employer, entered by hand", /^Entered by hand/],
  ])("a wage line's title and reason: %s", (_, l, title, why) => {
    expect(wageLineTitle(l)).toBe(title);
    expect(wageLineWhy(l)).toMatch(why);
  });

  test("cards whose names repeat are told apart by position", () => {
    expect(distinctNames(["A", "B", "A", "A"])).toEqual(["A", "B", "A (2)", "A (3)"]);
    expect(wageLineName(line({ employer: "Demo Employer (invented)", earner: "spouse_b" }))).toBe(
      "Demo Employer (invented), Spouse B",
    );
  });

  test("the earner is named only in a split", () => {
    expect([earnerLabel(null), earnerLabel("spouse_a"), earnerLabel("spouse_b")]).toEqual([
      undefined,
      "Spouse A",
      "Spouse B",
    ]);
  });

  test("the screen shows each W-2 line, the pay and the withholding, each with its rule", () => {
    render(<Wages estimate={ok(est)} employers={employersOf(entitiesIn(demoFiles))} />);
    expect(screen.getByRole("heading", { level: 1, name: "Wages" })).toBeTruthy();
    const lines = screen.getAllByTestId("wage-line");
    expect(lines.map((l) => l.getAttribute("aria-label"))).toEqual([
      "Box 1 and box 2, Example Employer Inc. (invented)",
      "Box 1 and box 2, Another employer, entered by hand",
    ]);
    expect(within(lines[0]!).getByText("$140,000")).toBeTruthy();
    expect(within(lines[1]!).getByText("$4,000")).toBeTruthy();
    expect(screen.getByText("Federal tax withheld for the year")).toBeTruthy();
    expect(open("About Wages (W-2 box 1), Example Employer Inc. (invented)").textContent).toContain(
      "Example Employer Inc. (invented) is named because the payroll feed",
    );
    cleanup();
    render(<Wages estimate={ok(est)} employers={employersOf(entitiesIn(demoFiles))} />);
    const total = open("About Federal income tax withheld (W-2 box 2)");
    expect(total.textContent).toContain("$20,000 withheld through Dec 14, 2026, and $2,000 more planned by the year end.");
    expect(screen.getByTestId("wages-source").textContent).toMatch(/^From paystubs \(demo-payroll, as of 2026-12-12\)/);
  });

  test("an engine without the lines shows the registry's employers", () => {
    const older = { ...est, income: { ...est.income, wages_by_source: undefined } };
    render(<Wages estimate={ok(older)} employers={employersOf(entitiesIn(demoFiles))} />);
    expect(screen.queryAllByTestId("wage-line")).toHaveLength(0);
    expect(screen.getByText("Example Employer Inc. (invented)")).toBeTruthy();
  });
});

describe("trading", () => {
  test("the 1099-Bs are due February 15 of the next year", () => {
    expect(due1099B(2026)).toBe("2027-02-15");
  });

  test.each([
    ["the demo's as-of date", "2026-12-14", true],
    ["the day before they are due", "2027-02-14", true],
    ["the day they are due", "2027-02-15", false],
    ["after", "2027-03-01", false],
    ["no as-of date", undefined, true],
  ])("estimated until the 1099-Bs are due: %s", (_, asOf, before) => {
    expect(stillEstimated({ ...est, as_of: asOf } as Estimate).before).toBe(before);
  });

  test("what is not settled: sales with no purchase, open option lots, loss washed into next year", () => {
    const r = est.realized!;
    expect(stillEstimated(est).open).toEqual([]);
    expect(stillEstimated(est).from).toBe("the trades Example Brokerage (invented) and Sample Brokerage (invented) show day by day");
    const unsettled = {
      ...est,
      realized: {
        ...r,
        unmatched_closes: 1,
        unresolved_option_lots: 3,
        wash_sales: { ...r.wash_sales!, deferred_into_next_year: { amount: "500.00" } },
      },
    } as Estimate;
    expect(stillEstimated(unsettled).open).toEqual([
      "1 sale with no purchase found in the captured trades, so no basis yet",
      "3 option lots still open, whose outcome is not known yet",
      "$500 of loss washed by purchases early next year",
    ]);
    expect(stillEstimated({ ...est, realized: undefined }).from).toBe("the scenario's figures");
  });

  test("a book's wash-sale loss is summed across its terms", () => {
    const term = (wash: string) => ({ proceeds: "0", cost_basis: "0", gain: "0", wash_disallowed: wash, loss_deferred: "0" });
    const b = { label: "Sample Brokerage (invented)", short_term: term("1000"), long_term: term("250"), section_1256: term("0") };
    expect(bookWashTotal(b as unknown as RealizedBook)).toBe(1250);
    expect(bookWashTotal({ ...b, section_1256: undefined } as unknown as RealizedBook)).toBe(1250);
  });

  test("where a wash sale's disallowed loss went", () => {
    const w = est.realized!.wash_sales!;
    expect(washWhy(w)).toBe(
      "$1,000 of loss on 1 sale was disallowed. The replacement shares were sold within the year, so the loss already counts in this year's gains.",
    );
    const spread = {
      ...w,
      pairs_affected: 2,
      disallowed_total: { amount: "3000.00" },
      deferred_into_open_basis: { amount: "1000.00" },
      deferred_into_next_year: { amount: "1000.00" },
      disallowed_by_retirement: { amount: "1000.00" },
    };
    expect(washWhy(spread)).toBe(
      "$3,000 of loss on 2 sales was disallowed. $1,000 of it is in the basis of shares still held, and comes back when they are sold. $1,000 moved into shares bought early next year. $1,000 was washed by purchases in a retirement account and is lost.",
    );
    expect(washWhy({ ...w, disallowed_total: { amount: "0.00" } })).toMatch(/^No loss in the captured trades/);
  });

  test("a split's shares after it, and what is not settled about one", () => {
    const s = est.realized!.splits![0]!;
    expect(splitSharesAfter(s)).toBe(200);
    expect(splitSharesAfter({ ...s, ratio: { new: 1, old: 10 }, held_before: "250" })).toBe(25);
    expect(splitSharesAfter({ ...s, ratio: null } as unknown as RealizedSplit)).toBeNull();
    expect(splitSharesAfter({ ...s, held_before: undefined } as unknown as RealizedSplit)).toBeNull();
    const odd = { ...s, ratio: null, cash_in_lieu: { amount: "12.00" }, problems: ["no purchase found"] };
    expect(splitWhy(odd as unknown as RealizedSplit)).toBe(
      "SAMPLE split Ratio unknown on Jul 1, 2026. $12 paid for a fractional share counts as a sale of it. Not settled: no purchase found.",
    );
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
  test("Schedule C's lines by name, the rule behind each asset, and the assumed-wages note", () => {
    expect(["13", "24b", "27a", "99"].map(scheduleCLine)).toEqual([
      "Depreciation and section 179",
      "Deductible meals",
      "Other expenses",
      "Line 99",
    ]);
    const m = (amount: string) => ({ amount, currency: "USD" });
    const listed = ["equipment.placed_in_service", "sec179", "bonus", "macrs.gds"];
    const all = new Set(listed);
    const asset = { item: "x", business_cost: m("1.00"), placed_in_service: null, deduction: m("1.00"), rules: listed };
    expect(assetRule({ ...asset, section_179_allowed: m("1.00") }, all)).toBe("sec179");
    expect(assetRule({ ...asset, section_179_allowed: m("0.00"), bonus: m("1.00") }, all)).toBe("bonus");
    expect(assetRule({ ...asset, depreciation: m("1.00") }, all)).toBe("macrs.gds");
    // Nothing deducted yet, or a rule the portal does not know: the first the engine listed.
    expect(assetRule(asset, all)).toBe("equipment.placed_in_service");
    expect(assetRule({ ...asset, rules: ["renamed.rule"] }, new Set(["renamed.rule"]))).toBe("renamed.rule");
    expect(assetRule({ ...asset, rules: undefined }, all)).toBeUndefined();
    // The demo's laptop, against the rules the engine actually sent.
    const studio = est.business![0]!;
    const applied = new Set(studio.rules!.map((r) => r.id));
    expect(assetRule(studio.assets![0]!, applied)).toBe("sec179");
    expect(ssWagesAssumedNote("taxpayer")).toBe(
      "Taxpayer: Social Security wages were assumed to be $0. Enter W-2 boxes 3 and 7 (social_security_wages) to make the wage-base cap exact.",
    );
    expect(ssWagesAssumedNote("spouse")).toContain("(spouse_social_security_wages)");
  });

  test("an older engine: not in the estimate yet, with the rules it will apply", () => {
    render(<Business estimate={ok({ ...est, business: undefined })} />);
    expect(screen.getByTestId("business-none").textContent).toMatch(/^Not in the estimate yet/);
    const rules = screen.getByRole("list", { name: "Schedule C rules" });
    expect(within(rules).getAllByRole("listitem")).toHaveLength(BUSINESS_RULES.length);
    expect(open("About Start-up costs").textContent).toContain("IRC § 195(b)");
  });

  test("an engine that found no business says so for the year", () => {
    render(<Business estimate={ok({ ...est, business: [] })} />);
    expect(screen.getByTestId("business-none").textContent).toMatch(/^No business in 2026\./);
  });

  test("the demo's begun business: its lines, net profit, start-up costs and equipment", () => {
    render(<Business estimate={ok(est)} />);
    const [studio] = screen.getAllByTestId("business");
    expect(studio!.getAttribute("aria-label")).toBe("Schedule C, Demo Design Studio (invented)");
    const rows = within(studio!).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows[0]).toContain("Gross receipts");
    expect(rows[0]).toContain("$15,000");
    expect(rows.some((r) => r?.includes("Supplies") && r.includes("$1,500"))).toBe(true);
    expect(rows.at(-1)).toContain("Net profit");
    expect(rows.at(-1)).toContain("$7,300");
    const net = open("About Schedule C: profit or loss from a business, Demo Design Studio (invented)");
    const link = within(net).getAllByRole("link")[0]!;
    expect(link.getAttribute("href")).toBe("https://www.law.cornell.edu/uscode/text/26/61");
    const startup = screen.getByRole("list", { name: "Start-up costs, Demo Design Studio (invented)" });
    expect(startup.textContent).toContain("$3,000");
    const equipment = screen.getByRole("list", { name: "Equipment, Demo Design Studio (invented)" });
    expect(equipment.textContent).toContain("laptop");
    expect(screen.getByRole("list", { name: "Section 179 limits" }).textContent).toContain("$2,000");
  });

  test("self-employment tax and the QBI deduction, each with the engine's rule", () => {
    render(<Business estimate={ok(est)} />);
    const se = screen.getByRole("list", { name: "Self-employment tax, Demo Design Studio (invented)" });
    const rows = within(se).getAllByRole("listitem").map((li) => li.textContent);
    expect(rows[0]).toContain("$754");
    expect(rows[1]).toContain("$377");
    expect(rows[2]).toContain("$1,385");
    expect(open("About Self-employment tax, Demo Design Studio (invented)").textContent).toContain("IRC § 1401(a)");
    expect(open("About Qualified business income deduction, Demo Design Studio (invented)").textContent).toContain(
      "IRC § 199A",
    );
  });

  test("the household's Schedule SE and QBI cards, from the recorded box 3 wages", () => {
    render(<Business estimate={ok(est)} />);
    const se = screen.getByRole("list", { name: "Schedule SE" });
    const ssRow = within(se)
      .getAllByRole("listitem")
      .find((li) => li.textContent?.startsWith("Social Security wages"))!;
    expect(ssRow.textContent).toContain("W-2 boxes 3 and 7, recorded");
    expect(ssRow.textContent).toContain("$180,000");
    expect(ssRow.textContent).not.toContain("Assumed");
    expect(se.textContent).toContain("$4,500");
    expect(screen.queryByTestId("ss-wages-assumed")).toBeNull();
    expect(screen.getByRole("list", { name: "Schedule SE totals" }).textContent).toContain("$377");
    const qbi = screen.getByRole("list", { name: "QBI deduction" });
    expect(within(qbi).getAllByRole("listitem").at(-1)!.textContent).toContain("$1,385");
  });

  test("Social Security wages not recorded: a plain note says they were assumed", () => {
    const people = est.schedule_se!.people.map((p) => ({ ...p, social_security_wages_assumed: true }));
    render(<Business estimate={ok({ ...est, schedule_se: { ...est.schedule_se!, people } })} />);
    expect(screen.getByTestId("ss-wages-assumed").textContent).toMatch(/^Taxpayer: Social Security wages were assumed/);
    const ssRow = within(screen.getByRole("list", { name: "Schedule SE" }))
      .getAllByRole("listitem")
      .find((li) => li.textContent?.startsWith("Social Security wages"))!;
    // The figure Schedule SE used is the assumption, never shown as box 3.
    expect(ssRow.textContent).toContain("Assumed (used for the cap)");
    expect(ssRow.textContent).not.toContain("W-2 boxes 3 and 7");
  });

  test("the business not begun says so, with its start-up costs waiting and no SE card", () => {
    render(<Business estimate={ok(est)} />);
    const callout = screen.getByTestId("business-not-begun").textContent;
    expect(callout).toContain("Not begun yet.");
    expect(callout).toContain("Its $1,200 of start-up costs carry to the year it begins.");
    expect(callout).toContain("IRC § 195(b)");
    expect(screen.getByRole("heading", { name: "Sample Bakery (invented)" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Self-employment tax, Sample Bakery (invented)" })).toBeNull();
    const rules = screen.getByRole("list", { name: "Rules applied, Sample Bakery (invented)" });
    expect(within(rules).getAllByRole("listitem").length).toBeGreaterThan(0);
  });
});

describe("rental", () => {
  test("the worksheets' trails, and of them the ones behind depreciation", () => {
    const t = { kind: "pulled" } as FigureTrail;
    const provenance = {
      wages: t,
      "schedule_e.0.rents": t,
      "schedule_e.0.depreciation": t,
      "schedule_e.1.assets.0.basis": t,
      schedule_e_note: t,
    };
    expect(rentalPaths(provenance)).toEqual({
      all: ["schedule_e.0.rents", "schedule_e.0.depreciation", "schedule_e.1.assets.0.basis"],
      depreciation: ["schedule_e.0.depreciation", "schedule_e.1.assets.0.basis"],
    });
    expect(rentalPaths(undefined)).toEqual({ all: [], depreciation: [] });
  });

  test.each([
    ["not passive", { non_passive: true }, /^The rental is not passive/],
    ["sold", { disposed: true, released: { amount: "4000.00" } }, /^The rental was sold this year, so \$4,000/],
    ["a profit", { rental_net: { amount: "3000.00" } }, /^The rental made money/],
  ])("what the passive limit did: %s", (_, p, want) => {
    expect(passiveWhy(p as Parameters<typeof passiveWhy>[0])).toMatch(want);
  });

  test("the Schedule E result and the passive limit, with why the loss is suspended", () => {
    render(<Rental estimate={ok(est)} />);
    expect(screen.getByRole("heading", { level: 1, name: "Rental" })).toBeTruthy();
    expect(screen.getByText("Suspended, carried to next year")).toBeTruthy();
    const tip = open("About Passive activity loss limit");
    expect(tip.textContent).toContain("Income for the allowance is $204,923, so the allowance is $0.");
  });

  test("a property's expense lines: the form's order, zeros left out, a new line by its own name", () => {
    const m = (amount: string) => ({ amount });
    expect(
      rentalExpenses({
        rents: m("24000.00"),
        repairs: m("2000.00"),
        mortgage_interest: m("8000.00"),
        hoa: m("0.00"),
        depreciation: m("9000.00"),
        pest_control: m("120.00"),
      }).map((e) => [e.label, e.amount.amount]),
    ).toEqual([
      ["Mortgage interest", "8000.00"],
      ["Repairs", "2000.00"],
      ["pest control", "120.00"],
    ]);
  });

  test("each property's lines, depreciation and net, each with its rule", () => {
    render(<Rental estimate={ok(est)} />);
    const card = screen.getByTestId("rental-property");
    expect(card.getAttribute("aria-label")).toBe("Schedule E, Demo Rental Home (invented)");
    expect(within(card).getByText("Rents received")).toBeTruthy();
    expect(within(card).getByText("$24,000")).toBeTruthy();
    expect(within(card).getByText("Mortgage interest")).toBeTruthy();
    expect(within(card).getByText("Net")).toBeTruthy();
    expect(open("About Rental depreciation, Demo Rental Home (invented)").textContent).toContain(
      "$9,000, entered in the worksheet.",
    );
    expect(screen.queryByRole("button", { name: "About Rental depreciation" })).toBeNull();
  });

  test("no rental, no figures", () => {
    const none = { ...est, income: { ...est.income, schedule_e_net: { amount: "0.00" }, passive: undefined } };
    render(<Rental estimate={ok(none)} />);
    expect(screen.getByText("No rental in 2026")).toBeTruthy();
  });
});
