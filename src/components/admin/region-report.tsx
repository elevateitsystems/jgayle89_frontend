"use client";

import Link from "next/link";
import { Download } from "lucide-react";
import { RegionAssignees, useRegionCounts } from "./region-summary";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { Button } from "@/components/ui/button";
import { useRegions } from "@/features/members/hooks";
import { addDays } from "@/lib/date";
import { downloadCsv } from "@/lib/download";
import type { RegionalGroup } from "@/types";

/** Reports → Regions: the same saved groups used for search and assignments, summarised side by side. */
export function RegionReport() {
  const groups = useRegions();
  const counts = useRegionCounts();
  const since = addDays(-90);
  const figures = (g: RegionalGroup) => {
    const c = counts(g);
    return { members: c.members.length, paid: c.members.filter((m) => m.tiers.some((t) => t !== "Free")).length, recent: c.members.filter((m) => m.joined >= since).length, businesses: c.businesses.length };
  };
  const number = (key: keyof ReturnType<typeof figures>, header: string, hideBelow?: "sm" | "md"): Column<RegionalGroup> => ({ id: key, header, hideBelow, sort: (g) => figures(g)[key], cell: (g) => <span className="tabular-nums">{figures(g)[key]}</span> });
  const columns: Column<RegionalGroup>[] = [
    { id: "name", header: "Region", sort: (g) => g.name, cell: (g) => <span className="block max-w-[16rem]"><Link href={`/admin/regions/${g.id}`} className="font-semibold text-olive-950 hover:underline">{g.name}</Link><span className="block text-xs text-muted-foreground">{g.states.length} states{g.tiers.length ? ` · ${g.tiers.join(", ")} only` : ""}</span></span> },
    number("members", "Members"),
    number("paid", "Paid", "sm"),
    number("recent", "New (90 days)", "md"),
    number("businesses", "Businesses", "sm"),
    { id: "who", header: "Responsible", hideBelow: "md", cell: (g) => <span className="block max-w-[18rem] text-sm"><RegionAssignees group={g} /></span> },
  ];
  return (
    <DataTable
      rows={groups}
      columns={columns}
      rowKey={(g) => g.id}
      label="Regional report"
      actions={<Button variant="outline" disabled={groups.length === 0} onClick={() => downloadCsv("regional-report.csv", [["region", "states", "members", "paid_members", "new_members_90_days", "businesses"], ...groups.map((g) => { const f = figures(g); return [g.name, g.states.join(" "), f.members, f.paid, f.recent, f.businesses]; })])}><Download /> Export CSV</Button>}
      empty={{ title: "No regional groups", description: "Create groups under Regional Groups to report on them." }}
    />
  );
}
