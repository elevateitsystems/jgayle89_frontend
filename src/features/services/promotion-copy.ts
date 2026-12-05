/**
 * Plain-language details for a public promotion card, derived from the promotion record so admin edits stay
 * accurate. Pure: no React or storage.
 */
import type { MembershipPlan, ServiceListing, ServicePromotion } from "../../types/index.ts";

const usd = (n: number) => "$" + (Number.isInteger(n) ? String(n) : n.toFixed(2));

export function promotionSummary(p: Pick<ServicePromotion, "kind" | "value">): string {
  switch (p.kind) {
    case "percent_off":
      return `Save ${p.value}% on the list price of eligible services.`;
    case "amount_off":
      return `Take ${usd(p.value)} off the list price of an eligible service.`;
    case "free_months":
      return p.value === 1 ? "Your first month of an eligible monthly service is free." : `${p.value} months of an eligible monthly service are free.`;
    case "free_consultation":
      return "A consultation at no charge for eligible members.";
    case "member_price":
      return `Pay the member price of ${usd(p.value)} instead of the list price.`;
  }
}

export function promotionServices(p: Pick<ServicePromotion, "serviceIds">, services: Pick<ServiceListing, "id" | "name">[]): string {
  if (p.serviceIds.length === 0) return "All additional services";
  const names = p.serviceIds.flatMap((id) => services.find((s) => s.id === id)?.name ?? []);
  if (names.length === 0) return "Selected services";
  return names.length <= 2 ? names.join(" and ") : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
}

type PlanRef = Pick<MembershipPlan, "id" | "name" | "audience">;
const AUDIENCE: Record<MembershipPlan["audience"], string> = { veteran: "Veteran / Military", civilian: "Civilian", business: "Business" };

/** e.g. "Veteran / Military: Plus, Pro · Civilian: Plus, Pro". */
export function promotionEligibility(p: Pick<ServicePromotion, "planIds" | "memberIds" | "badgeIds" | "categoryIds" | "states">, plans: PlanRef[]): string {
  const targeted = [p.memberIds, p.badgeIds, p.categoryIds, p.states].some((list) => (list?.length ?? 0) > 0);
  const suffix = targeted ? " (selected members only)" : "";
  if (p.planIds.length === 0) return `Every membership plan, including Free${suffix}`;
  const groups = new Map<MembershipPlan["audience"], string[]>();
  for (const id of p.planIds) {
    const plan = plans.find((x) => x.id === id);
    if (plan) groups.set(plan.audience, [...(groups.get(plan.audience) ?? []), plan.name]);
  }
  if (groups.size === 0) return `Selected membership plans${suffix}`;
  return [...groups].map(([a, names]) => `${AUDIENCE[a]}: ${names.join(", ")}`).join(" · ") + suffix;
}

/** Which kinds of account the promotion can apply to. */
export function promotionAudiences(p: Pick<ServicePromotion, "planIds">, plans: PlanRef[]): Set<MembershipPlan["audience"]> {
  const list = p.planIds.length === 0 ? plans : plans.filter((x) => p.planIds.includes(x.id));
  return new Set(list.map((x) => x.audience));
}
