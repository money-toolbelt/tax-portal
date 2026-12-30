// Small business: Schedule C. Each business the estimate carries shows its
// receipts, its Part II expense lines, its net profit, its start-up costs and
// equipment, and every rule the engine applied, in the engine's own words and
// citations. A business not begun yet shows that plainly: its start-up costs
// wait for the year it begins. Then Schedule SE for each person and the
// § 199A deduction for the household, with a note where Social Security wages
// were assumed.

import type { ReactNode } from "react";
import { RuleTip } from "../components/RuleTip";
import type { TrailCtx } from "../components/overview/FigureTrailTip";
import { Row } from "../components/overview/panels";
import { Section } from "../components/overview/ui";
import "../components/overview/overview.css";
import type { EstimateState } from "../estimate/compute";
import { day, dollars, num } from "../estimate/summary";
import { BUSINESS_RULES, RULES, type Rule } from "../rules/catalog";
import { assetRule, businessSubtitle, scheduleCLine, seOwner, ssWagesAssumedNote, startupWhy } from "../rules/business";
import { distinctNames } from "../rules/why";
import type { BusinessRule, Estimate, ScheduleCBusiness } from "../types";
import { asOfLine, PageHead, WithEstimate } from "./common";

export function Business({ estimate }: { estimate: EstimateState }) {
  return (
    <WithEstimate estimate={estimate}>
      {(est) => (
        <>
          <PageHead title="Small business" overline={asOfLine(est)} />
          {est.business && est.business.length > 0 ? <Businesses est={est} /> : <NoBusiness est={est} />}
        </>
      )}
    </WithEstimate>
  );
}

/** No business in the estimate: an engine that computes them found none, or
 *  an older engine does not compute them. Either way, the rules it applies. */
function NoBusiness({ est }: { est: Estimate }) {
  const computes = est.business !== undefined;
  return (
    <>
      <p className="callout" data-testid="business-none">
        {computes
          ? `No business in ${est.tax_year}. One shows here once the scenario lists it under businesses.`
          : "Not in the estimate yet: this engine does not compute Schedule C."}
      </p>
      <Section title="The rules it applies" subtitle="Schedule C, Form 4562 and Schedule SE">
        <ul className="rows" aria-label="Schedule C rules">
          {BUSINESS_RULES.map((id) => (
            <Row key={id} label={RULES[id].title} extra={<RuleTip rule={RULES[id]} />} value="—" />
          ))}
        </ul>
      </Section>
    </>
  );
}

function Businesses({ est }: { est: Estimate }) {
  const trails: TrailCtx = { provenance: est.provenance, decisions: undefined, focus: null };
  const businesses = est.business ?? [];
  const names = distinctNames(businesses.map((b) => b.name));
  return (
    <>
      <section className="hero hero-small">
        <p className="hero-label">Net profit, Schedule C</p>
        <p className="hero-figure">{dollars(est.income?.schedule_c_net)}</p>
        <p className="hero-sub">
          {businesses.length === 1 ? "One business" : `${businesses.length} businesses`}, on Schedule 1 line 3
        </p>
      </section>
      {businesses.map((b, i) => (
        <BusinessCards key={b.id} b={b} name={names[i]!} trails={trails} />
      ))}
      <ScheduleSECard est={est} trails={trails} />
      <QbiCard est={est} trails={trails} />
      <Section179Card est={est} />
    </>
  );
}

/** A rule as the engine explained it: its text and citations verbatim. */
const engineRule = (r: BusinessRule): Pick<Rule, "title" | "what" | "cites"> => ({
  title: r.title,
  what: r.explanation,
  cites: r.citation,
});

type Tip = (id: string | undefined, why?: string) => ReactNode;

function BusinessCards({ b, name, trails }: { b: ScheduleCBusiness; name: string; trails: TrailCtx }) {
  const rules = new Map((b.rules ?? []).map((r) => [r.id, r]));
  // The engine's own rule, when it applied it to this business.
  const tip: Tip = (id, why) => {
    const r = id === undefined ? undefined : rules.get(id);
    return r ? (
      <RuleTip rule={engineRule(r)} why={why} paths={r.figures ?? []} trails={trails} context={name} />
    ) : undefined;
  };
  const begun = b.status === "begun";
  return (
    <>
      <Section title={b.name} subtitle={businessSubtitle(b)}>
        {begun ? (
          <ul className="rows" aria-label={`Schedule C, ${name}`} data-testid="business">
            <Row label="Gross receipts" hint="Line 1" value={dollars(b.gross_receipts)} />
            {(b.lines ?? [])
              .filter((l) => (num(l.amount) ?? 0) !== 0)
              .map((l) => (
                <Row key={l.line} label={scheduleCLine(l.line)} hint={`Line ${l.line}`} value={dollars(l.amount)} />
              ))}
            <Row label="Total expenses" hint="Line 28" value={dollars(b.expenses)} />
            <Row total label="Net profit" hint="Line 31" extra={tip("schedule_c")} value={dollars(b.net_profit)} />
          </ul>
        ) : (
          <NotBegun b={b} name={name} tip={tip} />
        )}
      </Section>
      {begun && <StartupCard b={b} name={name} tip={tip} />}
      {begun && <EquipmentCard b={b} name={name} tip={tip} />}
      {begun && <SelfEmploymentCard b={b} name={name} tip={tip} />}
      <RulesCard b={b} name={name} trails={trails} />
    </>
  );
}

function NotBegun({ b, name, tip }: { b: ScheduleCBusiness; name: string; tip: Tip }) {
  const carried = b.startup?.carried_forward;
  return (
    <>
      <p className="callout" data-testid="business-not-begun">
        Not begun yet.{" "}
        {(num(carried) ?? 0) > 0 ? `Its ${dollars(carried)} of start-up costs carry to the year it begins. ` : ""}
        Nothing is deducted or depreciated until it begins (IRC § 195(b)).
      </p>
      <ul className="rows" aria-label={`Schedule C, ${name}`} data-testid="business">
        <Row
          label="Start-up costs, waiting"
          hint="Deducted from the year it begins"
          extra={tip("sec195.not_begun")}
          value={dollars(carried)}
        />
      </ul>
    </>
  );
}

function StartupCard({ b, name, tip }: { b: ScheduleCBusiness; name: string; tip: Tip }) {
  const s = b.startup;
  if (!s || (num(s.pool) ?? 0) === 0) return null;
  return (
    <Section title="Start-up costs" subtitle={`Section 195, ${b.name}`}>
      <ul className="rows" aria-label={`Start-up costs, ${name}`}>
        <Row label="Spent before it began" value={dollars(s.pool)} />
        <Row label="Deducted this year" extra={tip(s.rule ?? "sec195.startup", startupWhy(s))} value={dollars(s.deduction)} />
        <Row total label="Still to deduct" hint="Over the rest of the 180 months" value={dollars(s.carried_forward)} />
      </ul>
    </Section>
  );
}

function EquipmentCard({ b, name, tip }: { b: ScheduleCBusiness; name: string; tip: Tip }) {
  const assets = b.assets ?? [];
  const applied = new Set((b.rules ?? []).map((r) => r.id));
  if (assets.length === 0) return null;
  const labels = distinctNames(assets.map((a) => a.item || a.description || "Equipment"));
  return (
    <Section title="Equipment" subtitle={`Form 4562, ${b.name}`}>
      <ul className="rows" aria-label={`Equipment, ${name}`}>
        {assets.map((a, i) => (
          <Row
            key={labels[i]}
            label={labels[i]!}
            hint={a.placed_in_service ? `In service ${day(a.placed_in_service)}` : "Not in service yet"}
            extra={tip(
              assetRule(a, applied),
              `${dollars(a.business_cost)} of business cost; ${dollars(a.deduction)} deducted this year.`,
            )}
            value={dollars(a.deduction)}
          />
        ))}
      </ul>
    </Section>
  );
}

/** This business's share of Schedule SE and the § 199A deduction, each
 *  with the engine's rule. */
function SelfEmploymentCard({ b, name, tip }: { b: ScheduleCBusiness; name: string; tip: Tip }) {
  return (
    <Section title="Self-employment tax and QBI" subtitle={`Schedule SE and Form 8995, ${b.name}`}>
      <ul className="rows" aria-label={`Self-employment tax, ${name}`}>
        <Row label="Self-employment tax" extra={tip("se_tax")} value={dollars(b.se_tax)} />
        <Row
          label="Half of it, deducted from income"
          hint="Schedule 1 line 15"
          extra={tip("se_tax.deduction")}
          value={dollars(b.se_tax_deduction)}
        />
        <Row label="QBI deduction" hint="Before the household's income cap" extra={tip("qbi")} value={dollars(b.qbi_deduction)} />
      </ul>
    </Section>
  );
}

/** The engine's rules across every business, by id: the household cards
 *  explain themselves with the same words the business cards use. */
function householdRules(est: Estimate): Map<string, BusinessRule> {
  const out = new Map<string, BusinessRule>();
  for (const b of est.business ?? []) for (const r of b.rules ?? []) if (!out.has(r.id)) out.set(r.id, r);
  return out;
}

function ruleTip(rules: Map<string, BusinessRule>, id: string, trails: TrailCtx, context?: string) {
  const r = rules.get(id);
  return r ? <RuleTip rule={engineRule(r)} paths={r.figures ?? []} trails={trails} context={context} /> : undefined;
}

/** Schedule SE for each person with a business, and Form 8959 Part II. */
function ScheduleSECard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const se = est.schedule_se;
  if (!se || se.people.length === 0) return null;
  const rules = householdRules(est);
  const two = se.people.length > 1;
  const am = se.additional_medicare;
  return (
    <Section title="Schedule SE" subtitle="Self-employment tax, every business together">
      {se.people
        .filter((p) => p.social_security_wages_assumed)
        .map((p) => (
          <p key={p.owner} className="callout" data-testid="ss-wages-assumed">
            {ssWagesAssumedNote(p.owner)}
          </p>
        ))}
      {se.people.map((p) => {
        const who = two ? seOwner(p.owner) : undefined;
        return (
          <ul key={p.owner} className="rows" aria-label={`Schedule SE${who ? `, ${who}` : ""}`}>
            <Row label="Net profit" hint={who} value={dollars(p.net_profit)} />
            <Row label="Self-employment income" hint="92.35% of it" value={dollars(p.self_employment_income)} />
            <Row
              label="Social Security wages"
              hint={p.social_security_wages_assumed ? "Assumed (used for the cap)" : "W-2 boxes 3 and 7, recorded"}
              value={dollars(p.social_security_wages)}
            />
            <Row
              label="Wage base left"
              extra={ruleTip(rules, "se_tax.wage_base", trails, who)}
              value={dollars(p.wage_base_left)}
            />
            <Row label="Social Security tax" hint="12.4%" value={dollars(p.social_security_tax)} />
            <Row label="Medicare tax" hint="2.9%" value={dollars(p.medicare_tax)} />
            <Row total label="Self-employment tax" extra={ruleTip(rules, "se_tax", trails, who ?? "Schedule SE")} value={dollars(p.tax)} />
          </ul>
        );
      })}
      <ul className="rows" aria-label="Schedule SE totals">
        {am && (num(am.tax) ?? 0) > 0 && (
          <Row
            label="Additional Medicare tax"
            hint="Form 8959 Part II, 0.9%"
            extra={ruleTip(rules, "se_tax.additional_medicare", trails)}
            value={dollars(am.tax)}
          />
        )}
        <Row
          label="Deducted from income"
          hint="Schedule 1 line 15"
          extra={ruleTip(rules, "se_tax.deduction", trails, "Schedule SE")}
          value={dollars(est.adjustments?.self_employment_tax ?? se.deduction)}
        />
      </ul>
    </Section>
  );
}

/** The § 199A worksheet: each business's 20%, the income cap, the deduction. */
function QbiCard({ est, trails }: { est: Estimate; trails: TrailCtx }) {
  const q = est.qbi;
  if (!q || (q.businesses ?? []).every((b) => (num(b.qbi) ?? 0) === 0)) return null;
  const rules = householdRules(est);
  const over = (num(q.over_threshold) ?? 0) > 0;
  return (
    <Section title="Qualified business income deduction" subtitle={over ? "Form 8995-A" : "Form 8995"}>
      <ul className="rows" aria-label="QBI deduction">
        <Row label="20% of qualified business income" value={dollars(q.combined)} />
        <Row label="Income cap" hint="20% of taxable income less capital gains" value={dollars(q.income_cap)} />
        {over && (
          <Row
            label="Over the threshold"
            hint={`Threshold ${dollars(q.threshold)}`}
            extra={ruleTip(rules, "qbi.wage_limit", trails)}
            value={dollars(q.over_threshold)}
          />
        )}
        {q.minimum_applied && <Row label="Minimum deduction applied" extra={ruleTip(rules, "qbi.minimum", trails)} value="Yes" />}
        <Row total label="QBI deduction" extra={ruleTip(rules, "qbi", trails, "the household")} value={dollars(q.deduction)} />
        {(num(q.loss_carryforward) ?? 0) !== 0 && (
          <Row
            label="Loss carried to next year"
            extra={ruleTip(rules, "qbi.loss", trails)}
            value={dollars(q.loss_carryforward)}
          />
        )}
      </ul>
    </Section>
  );
}

/** Every rule the engine applied to the business, in its catalog order. */
function RulesCard({ b, name, trails }: { b: ScheduleCBusiness; name: string; trails: TrailCtx }) {
  const rules = b.rules ?? [];
  if (rules.length === 0) return null;
  return (
    <Section title="How the rules applied" subtitle={b.name}>
      <ul className="rows" aria-label={`Rules applied, ${name}`}>
        {rules.map((r) => (
          <Row
            key={r.id}
            label={r.title}
            extra={<RuleTip rule={engineRule(r)} paths={r.figures ?? []} trails={trails} context={`${name}, rules`} />}
            value={r.amount ? dollars(r.amount) : "—"}
          />
        ))}
      </ul>
    </Section>
  );
}

/** Form 4562's § 179 limits, across every business, when any is elected. */
function Section179Card({ est }: { est: Estimate }) {
  const s = est.form_4562?.section_179;
  if (!s || (num(s.elected) ?? 0) === 0) return null;
  return (
    <Section title="Section 179 limits" subtitle="Form 4562 Part I, every business together">
      <ul className="rows" aria-label="Section 179 limits">
        <Row label="Elected" value={dollars(s.elected)} />
        <Row label="Dollar limit" value={dollars(s.dollar_limit)} />
        <Row label="Business income limit" value={dollars(s.business_income_limit)} />
        <Row total label="Allowed" value={dollars(s.allowed)} />
        {(num(s.carryover) ?? 0) > 0 && <Row label="Carried to next year" value={dollars(s.carryover)} />}
      </ul>
    </Section>
  );
}
