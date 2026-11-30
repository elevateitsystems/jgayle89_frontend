"use client";

import Link from "next/link";
import { useMemo } from "react";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ShieldAlert } from "lucide-react";
import { AccessDenied } from "@/components/auth/access-gate";
import { AppShell, type ShellNavGroup } from "@/components/dashboard/app-shell";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/hooks/use-session";
import { useHydrated } from "@/hooks/use-store";
import { FeatureGate } from "@/components/features/feature-gate";
import { useFeatureLinks } from "@/hooks/use-features";
import { FEATURES, featureForPath } from "@/lib/site-features";
import { PERSONA_LABEL, activeNavItem, canOpenDashboardPath, isMemberPersona, navFor, personaOf } from "@/features/dashboard/nav";
import { cn } from "@/lib/utils";

function Notice({ title, description, href, label }: { title: string; description: string; href: string; label: string }) {
  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center sm:py-28">
      <span className="flex size-14 items-center justify-center rounded-full bg-olive-100 text-olive-700">
        <ShieldAlert className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl font-semibold text-olive-950 sm:text-3xl">{title}</h1>
      <p className="mt-2 text-muted-foreground">{description}</p>
      <Link href={href} className={cn(buttonVariants({ size: "lg" }), "mt-7")}>
        <LayoutDashboard /> {label}
      </Link>
    </div>
  );
}

/**
 * Chrome + access control for /dashboard. Veteran, Civilian and Business Owner accounts each get their own
 * navigation; they can only open pages that appear in it. Admin/Staff use /admin instead.
 */
export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const user = useSession();
  const hydrated = useHydrated();
  const memberPersona = personaOf(user);
  const links = useFeatureLinks(
    useMemo(() => (isMemberPersona(memberPersona) ? navFor(memberPersona).map((i) => ({ ...i, feature: featureForPath(i.href) })) : []), [memberPersona]),
  );
  const feature = featureForPath(pathname);
  const gated = (content: React.ReactNode) => (feature ? <FeatureGate feature={feature}>{content}</FeatureGate> : content);

  if (!hydrated) {
    return (
      <div className="min-h-dvh bg-sand-50 p-8" aria-busy="true" aria-label="Loading dashboard">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="mt-6 h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-dvh bg-sand-50">
        <AccessDenied state="signed-out" pathname={pathname} variant="member" />
      </div>
    );
  }

  const persona = personaOf(user);
  // Administrators can open a feature's member page to test it, whatever its status.
  const info = FEATURES.find((f) => f.key === feature);
  if (persona === "admin" && info?.memberPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return (
      <AppShell groups={[{ items: [{ label: "Back to Feature Visibility", href: "/admin/features", icon: LayoutDashboard, active: false }] }]} navLabel="Preview" title={`${info.label} (preview)`} roleLabel={PERSONA_LABEL.admin} logoHref="/admin">
        <p role="status" className="mb-4 rounded-md border border-brass/40 bg-brass-soft px-3 py-2 text-sm text-sand-700">
          Administrator preview of a member page, using your own account. Pages for business owners need a business account to show data.
        </p>
        {gated(children)}
      </AppShell>
    );
  }
  if (!isMemberPersona(persona)) {
    return (
      <div className="min-h-dvh bg-sand-50">
        <Notice
          title="Use the staff dashboard"
          description="Administrator and staff accounts manage Mission: SITREP from the management dashboard."
          href="/admin"
          label="Open management dashboard"
        />
      </div>
    );
  }

  const current = activeNavItem(persona, pathname);
  const groups: ShellNavGroup[] = [
    { items: links.map((i) => ({ label: i.label, href: i.href, icon: i.icon, publicPage: i.publicPage, tag: i.tag, active: current?.href === i.href })) },
  ];
  const allowed = canOpenDashboardPath(persona, pathname);

  return (
    <AppShell groups={groups} navLabel="Dashboard" title={current?.label ?? "Dashboard"} roleLabel={PERSONA_LABEL[persona]} logoHref="/dashboard">
      {allowed ? (
        gated(children)
      ) : (
        <Notice
          title="Not available for your account"
          description="That page isn't part of your dashboard. Head back to your overview to continue."
          href="/dashboard"
          label="Back to overview"
        />
      )}
    </AppShell>
  );
}
