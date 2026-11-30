"use client";

import Image from "next/image";
import Link from "next/link";
import { Award, Flag, FlaskConical, Handshake, Heart, Lock, Medal, Percent, ShieldCheck, Siren, Star, Utensils, type LucideIcon } from "lucide-react";
import { useBusinessBadges, useMemberBadges } from "@/features/badges/hooks";
import { appliesToBusiness, isInternalBadge } from "@/features/badges/rules";
import { cn } from "@/lib/utils";
import type { BadgeIconKey, BadgeTone, BusinessBadge } from "@/types";

export const BADGE_ICONS: Record<BadgeIconKey, LucideIcon> = {
  "shield-check": ShieldCheck,
  medal: Medal,
  handshake: Handshake,
  siren: Siren,
  percent: Percent,
  star: Star,
  flag: Flag,
  award: Award,
  heart: Heart,
  utensils: Utensils,
  flask: FlaskConical,
};
export const BADGE_ICON_KEYS = Object.keys(BADGE_ICONS) as BadgeIconKey[];

export const BADGE_TONES: Record<BadgeTone, string> = {
  olive: "bg-olive-100 text-olive-800 ring-olive-300",
  brass: "bg-brass-soft text-sand-700 ring-brass/50",
  sand: "bg-sand-100 text-olive-900 ring-sand-300",
  slate: "bg-olive-800 text-olive-50 ring-olive-900",
  red: "bg-destructive/10 text-destructive ring-destructive/30",
};
export const BADGE_TONE_KEYS = Object.keys(BADGE_TONES) as BadgeTone[];

/** The directory filtered to one badge. */
export const badgeDirectoryHref = (badgeId: string) => `/directory?badges=${encodeURIComponent(badgeId)}`;

type PillBadge = Pick<BusinessBadge, "name" | "icon" | "tone"> & Partial<Pick<BusinessBadge, "iconImage" | "visibility">>;

/** An uploaded icon when there is one, otherwise the built-in symbol. */
export function BadgeIcon({ badge, className }: { badge: PillBadge; className?: string }) {
  if (badge.iconImage) return <Image src={badge.iconImage} alt="" width={20} height={20} unoptimized className={cn("rounded-full object-cover", className)} />;
  const Icon = BADGE_ICONS[badge.icon] ?? Award;
  return <Icon className={className} aria-hidden />;
}

/** One badge as a compact pill: icon + name (never colour alone). With `href` it becomes a link. */
export function BadgePill({ badge, size = "sm", className, href }: { badge: PillBadge; size?: "sm" | "md"; className?: string; href?: string }) {
  const internal = !!badge.visibility && badge.visibility !== "public";
  const classes = cn(
    "inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full font-semibold ring-1 ring-inset",
    size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-3 py-1 text-xs",
    BADGE_TONES[badge.tone],
    internal && "border border-dashed border-current",
    href && "transition-shadow hover:underline hover:shadow-md",
    className,
  );
  const body = (
    <>
      <BadgeIcon badge={badge} className={size === "sm" ? "size-3" : "size-3.5"} />
      <span className="truncate">{badge.name}</span>
      {internal && (
        <>
          <Lock className="size-2.5 shrink-0" aria-hidden />
          <span className="sr-only">({badge.visibility === "admin" ? "admin only" : "staff only"} badge)</span>
        </>
      )}
    </>
  );
  return href ? (
    <Link href={href} className={classes} title={`Show all businesses with “${badge.name}”`}>{body}</Link>
  ) : (
    <span className={classes} title={internal ? "Internal badge — hidden from the public and members" : undefined}>{body}</span>
  );
}

/**
 * A business's badges as a wrapped row of pills; `max` collapses the rest into "+N". Business badges link to the
 * directory filtered by that badge. `relative z-10` keeps them clickable inside a card that is itself a link.
 */
export function BadgeRow({ businessId, max, className, size = "sm", leading }: { businessId: string; max?: number; className?: string; size?: "sm" | "md"; leading?: React.ReactNode }) {
  const badges = useBusinessBadges(businessId);
  if (badges.length === 0 && !leading) return null;
  // Public badges first so a card never spends its limited space on internal ones.
  const ordered = [...badges].sort((a, b) => Number(isInternalBadge(a)) - Number(isInternalBadge(b)));
  const shown = max ? ordered.slice(0, max) : ordered;
  const hidden = ordered.length - shown.length;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Business badges and status">
      {leading && <li>{leading}</li>}
      {shown.map((b) => (
        <li key={b.id} className="relative z-10 max-w-full"><BadgePill badge={b} size={size} href={appliesToBusiness(b) ? badgeDirectoryHref(b.id) : undefined} /></li>
      ))}
      {hidden > 0 && <li className="inline-flex items-center rounded-full bg-sand-100 px-2 py-0.5 text-[11px] font-semibold text-olive-900 ring-1 ring-inset ring-sand-300">+{hidden}<span className="sr-only"> more badges</span></li>}
    </ul>
  );
}

/** A member account's badges (not linked: the public directory lists businesses). */
export function MemberBadgeRow({ memberId, className }: { memberId: string; className?: string }) {
  const badges = useMemberBadges(memberId);
  if (badges.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label="Member badges">
      {badges.map((b) => <li key={b.id} className="max-w-full"><BadgePill badge={b} /></li>)}
    </ul>
  );
}

/** Profile-page list: each badge with what it means. */
export function BadgeDetailList({ businessId }: { businessId: string }) {
  const badges = useBusinessBadges(businessId);
  if (badges.length === 0) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {badges.map((b) => (
        <li key={b.id} className={cn("relative flex gap-3 rounded-md border bg-white p-3 transition-colors hover:border-olive-300", isInternalBadge(b) && "border-dashed")}>
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full ring-1 ring-inset", BADGE_TONES[b.tone])}><BadgeIcon badge={b} className="size-4" /></span>
          <div className="min-w-0 flex-1">
            <Link href={badgeDirectoryHref(b.id)} className="block break-words text-sm font-semibold text-olive-950 after:absolute after:inset-0 hover:text-olive-700 hover:underline">{b.name}</Link>
            <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{b.description}</p>
            {isInternalBadge(b) && <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-sand-700"><Lock className="size-3" aria-hidden /> Internal · hidden from the public</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
