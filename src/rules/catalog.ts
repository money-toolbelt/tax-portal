// The tax rules the income sections explain: what each is, and where it is
// written down. A rule's figure and why it is what it is come from the
// estimate on the screen that shows it; this file holds only the fixed text.
// Every citation names the statute or regulation first, then the IRS form or
// publication that carries it.

export interface Citation {
  /** What is cited, as a reader would write it: "IRC § 1091". */
  text: string;
  /** Where to read it: the statute at Cornell's LII, the form's IRS page. */
  url?: string;
}

export interface Rule {
  id: string;
  title: string;
  /** What the rule is, in plain words. */
  what: string;
  cites: Citation[];
}

const usc = (section: string, shown = `IRC § ${section}`): Citation => ({
  text: shown,
  url: `https://www.law.cornell.edu/uscode/text/26/${section}`,
});
const irs = (page: string, text: string): Citation => ({
  text,
  url: `https://www.irs.gov/forms-pubs/about-${page}`,
});

const W2 = irs("form-w-2", "Form W-2");
const PUB_550 = irs("publication-550", "Publication 550");
const F8949 = irs("form-8949", "Form 8949");
const SCHED_D = irs("schedule-d-form-1040", "Schedule D");
const SCHED_E = irs("schedule-e-form-1040", "Schedule E");
const PUB_527 = irs("publication-527", "Publication 527");
const F4562 = irs("form-4562", "Form 4562");
const PUB_946 = irs("publication-946", "Publication 946");

export const RULES = {
  // Wages (W-2)
  wages: {
    id: "wages",
    title: "Wages (W-2 box 1)",
    what:
      "Pay for work: salary, bonuses and taxable benefits, after pre-tax deductions such as 401(k) deferrals and " +
      "health premiums. Box 1 of each W-2 goes on Form 1040 line 1a.",
    cites: [usc("61", "IRC § 61(a)(1)"), W2],
  },
  withholding: {
    id: "withholding",
    title: "Federal income tax withheld (W-2 box 2)",
    what:
      "Tax each employer took from your pay and sent to the IRS. It counts as paid toward the year's tax " +
      "(Form 1040 line 25a), whenever in the year it was withheld.",
    cites: [usc("3402"), usc("31", "IRC § 31(a)"), W2],
  },
  dependentCare: {
    id: "dependent-care",
    title: "Dependent care benefits (W-2 box 10)",
    what:
      "Employer-provided dependent care is tax-free up to $7,500 a year ($3,750 married filing separately); " +
      "what is over that, or not backed by care expenses, is taxed as wages.",
    cites: [usc("129"), irs("form-2441", "Form 2441 Part III")],
  },
  additionalMedicare: {
    id: "additional-medicare",
    title: "Additional Medicare Tax",
    what:
      "0.9% on wages over $250,000 on a joint return ($200,000 single, $125,000 married filing separately). " +
      "An employer withholds it only on what it pays you over $200,000, so two incomes can owe more than was withheld.",
    cites: [usc("3101", "IRC § 3101(b)(2)"), usc("3102", "IRC § 3102(f)"), irs("form-8959", "Form 8959")],
  },

  // Trading
  holdingPeriod: {
    id: "holding-period",
    title: "Short-term and long-term",
    what:
      "Shares held more than a year give a long-term gain or loss, taxed at 0%, 15% or 20%. Held a year or less, " +
      "the result is short-term and taxed as ordinary income.",
    cites: [usc("1222"), usc("1", "IRC § 1(h)"), F8949, SCHED_D],
  },
  washSale: {
    id: "wash-sale",
    title: "Wash sales",
    what:
      "A loss is disallowed when substantially identical shares are bought within 30 days before or after the sale. " +
      "The loss moves into the new shares' basis, so it is put off, not lost, unless the new shares were bought in an " +
      "IRA, where it is lost for good (Rev. Rul. 2008-5).",
    cites: [usc("1091"), PUB_550],
  },
  split: {
    id: "split",
    title: "Stock splits",
    what:
      "A split is not taxed. The shares you held become more shares, their total basis is spread across the new " +
      "count, and they keep the original purchase date. Cash for a fractional share is a sale of that fraction.",
    cites: [usc("305", "IRC § 305(a)"), usc("307"), usc("1223", "IRC § 1223(4)"), PUB_550],
  },
  carryover: {
    id: "carryover",
    title: "Capital loss carryover",
    what:
      "A net capital loss reduces other income by up to $3,000 a year ($1,500 married filing separately). " +
      "The rest carries forward with no time limit, keeping its short- or long-term character, and nets against " +
      "later years' gains first.",
    cites: [usc("1211", "IRC § 1211(b)"), usc("1212", "IRC § 1212(b)"), SCHED_D],
  },
  section1256: {
    id: "section-1256",
    title: "Section 1256 contracts",
    what: "Futures and broad-based index options are taxed 60% long-term and 40% short-term, however long they were held.",
    cites: [usc("1256", "IRC § 1256(a)(3)"), irs("form-6781", "Form 6781")],
  },
  form1099b: {
    id: "1099-b",
    title: "Form 1099-B",
    what:
      "Each brokerage reports every sale, its basis and any wash sale on Form 1099-B, sent by February 15. " +
      "Until it arrives, these figures are worked out from the trades the brokerage shows day by day.",
    cites: [usc("6045", "IRC § 6045(b)"), irs("form-1099-b", "Form 1099-B")],
  },
  niit: {
    id: "niit",
    title: "Net investment income tax",
    what:
      "3.8% on the smaller of net investment income and income over $250,000 on a joint return ($200,000 single, " +
      "$125,000 married filing separately). Gains, dividends, interest and rents count; wages do not.",
    cites: [usc("1411"), irs("form-8960", "Form 8960")],
  },

  // Rental (Schedule E)
  rentalNet: {
    id: "rental-net",
    title: "Rental income and expenses",
    what:
      "Rent received, less the property's expenses: mortgage interest, property tax, insurance, repairs and " +
      "depreciation among them. A rental's mortgage interest and property tax go here, not on Schedule A.",
    cites: [usc("212"), SCHED_E, PUB_527],
  },
  rentalDepreciation: {
    id: "rental-depreciation",
    title: "Rental depreciation",
    what:
      "A residential rental building (not its land) is depreciated evenly over 27.5 years from the month it is " +
      "placed in service.",
    cites: [usc("168", "IRC § 168(c)"), F4562, PUB_527],
  },
  passiveLoss: {
    id: "passive-loss",
    title: "Passive activity loss limit",
    what:
      "A rental is passive, so its loss offsets only passive income. With active participation up to $25,000 of " +
      "loss is allowed against other income, phased out by half of income over $100,000, gone at $150,000. " +
      "What is not allowed is suspended and carried forward, and released in full when the property is sold.",
    cites: [usc("469", "IRC § 469(i)"), usc("469", "IRC § 469(g)"), irs("form-8582", "Form 8582")],
  },

  // Small business (Schedule C)
  scheduleC: {
    id: "schedule-c",
    title: "Business profit or loss",
    what: "Income from the business, less its ordinary and necessary expenses, on Schedule C.",
    cites: [usc("162"), irs("schedule-c-form-1040", "Schedule C")],
  },
  startupCosts: {
    id: "startup-costs",
    title: "Start-up costs",
    what:
      "Up to $5,000 of costs to get the business going is deducted in the year it starts, less any amount by " +
      "which those costs exceed $50,000. The rest is deducted evenly over 180 months from the month it starts.",
    cites: [usc("195", "IRC § 195(b)"), F4562],
  },
  placedInService: {
    id: "placed-in-service",
    title: "Placed in service",
    what:
      "Depreciation and § 179 begin when equipment is ready and available for its use in the business, not when " +
      "it is bought or paid for.",
    cites: [PUB_946],
  },
  section179: {
    id: "section-179",
    title: "Section 179 expensing",
    what:
      "An election to deduct the cost of qualifying equipment in the year it is placed in service rather than " +
      "depreciate it, up to a yearly limit and no more than the business's taxable income.",
    cites: [usc("179"), F4562],
  },
  bonusDepreciation: {
    id: "bonus-depreciation",
    title: "Bonus depreciation",
    what:
      "A first-year deduction of a set share of qualifying property's cost; what is left is depreciated over " +
      "the property's normal life.",
    cites: [usc("168", "IRC § 168(k)"), F4562],
  },
  deMinimis: {
    id: "de-minimis",
    title: "De minimis election",
    what:
      "A yearly election to deduct items costing up to $2,500 each, by invoice or item ($5,000 with an audited " +
      "financial statement), instead of capitalizing and depreciating them.",
    cites: [{ text: "Treas. Reg. § 1.263(a)-1(f)", url: "https://www.law.cornell.edu/cfr/text/26/1.263(a)-1" }],
  },
  businessUse: {
    id: "business-use",
    title: "Business-use share",
    what:
      "Property used both for business and personally is deducted only for its business share. Listed property, " +
      "such as a car, must be used more than half for business to take § 179 or bonus depreciation.",
    cites: [usc("280F", "IRC § 280F(b)"), PUB_946],
  },
  seTax: {
    id: "se-tax",
    title: "Self-employment tax",
    what:
      "15.3% on 92.35% of net earnings: 12.4% Social Security up to the year's wage base (less wages that already " +
      "count toward it) and 2.9% Medicare on all of it. Half of it is deducted from income.",
    cites: [
      usc("1401"),
      usc("1402", "IRC § 1402(a)(12)"),
      usc("164", "IRC § 164(f)"),
      irs("schedule-se-form-1040", "Schedule SE"),
    ],
  },
  qbi: {
    id: "qbi",
    title: "Qualified business income deduction",
    what:
      "Up to 20% of the business's qualified income is deducted. Above a taxable-income threshold it is limited " +
      "by wages paid and property held, and phased out for specified service businesses.",
    cites: [usc("199A"), irs("form-8995", "Form 8995")],
  },
} satisfies Record<string, Rule>;

export type RuleId = keyof typeof RULES;

/** The Schedule C rules the business section explains, in the order a
 *  return reaches them. */
export const BUSINESS_RULES: RuleId[] = [
  "scheduleC",
  "startupCosts",
  "placedInService",
  "section179",
  "bonusDepreciation",
  "deMinimis",
  "businessUse",
  "seTax",
  "qbi",
];
