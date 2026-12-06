"use client";

import { useMemo, useState } from "react";
import { CalendarClock, CreditCard, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Panel } from "@/components/dashboard/panel";
import { ASSESSMENTS, TOP_CONCERNS, assessmentInfo, bookingPrice, hoursUntil, openSlots } from "@/features/financial/assessments";
import { useFinancialCases, useFinancialSettings } from "@/features/financial/hooks";
import { hasMilitary, missingFields } from "@/features/financial/snapshot";
import { formatDate, formatTime, localTodayISO } from "@/lib/date";
import { cn } from "@/lib/utils";
import { financialService } from "@/services/financial-service";
import { DataSection, SECTION_LABEL, sectionsFor, type SectionId } from "./data-editor";
import { money } from "./format";
import type { AppUser, AssessmentType, FinancialData, SnapshotCase } from "@/types";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

/* ───────── status pills: appointment, payment, questionnaire and report are separate (spec §2) ───────── */
const APPT: Record<SnapshotCase["appointment"]["status"], string> = { requested: "Requested", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled", no_show: "No-show" };
const PAY: Record<SnapshotCase["payment"]["status"], string> = { not_required: "No payment needed", included: "Included in plan", pending: "Payment due", paid: "Paid", refunded: "Refunded" };
const QUEST: Record<SnapshotCase["questionnaire"]["status"], string> = { not_started: "Not started", in_progress: "In progress", submitted: "Submitted" };
const REPORT: Record<SnapshotCase["report"]["status"], string> = { none: "Not started", draft: "Being prepared", in_progress: "Being prepared", ready: "Being reviewed", published: "Published", superseded: "Replaced by revision", archived: "Archived" };
export const STATUS_TEXT = { APPT, PAY, QUEST, REPORT };

function Pill({ label, value, tone }: { label: string; value: string; tone?: "warn" | "good" | "bad" }) {
  return (
    <div className="rounded-md border bg-white px-3 py-2">
      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn("text-sm font-semibold", tone === "warn" ? "text-amber-800" : tone === "good" ? "text-olive-800" : tone === "bad" ? "text-red-700" : "text-olive-950")}>{value}</p>
    </div>
  );
}

export function CaseStatus({ c }: { c: SnapshotCase }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Pill label="Appointment" value={APPT[c.appointment.status]} tone={c.appointment.status === "cancelled" || c.appointment.status === "no_show" ? "bad" : c.appointment.status === "completed" ? "good" : undefined} />
      <Pill label="Payment" value={PAY[c.payment.status]} tone={c.payment.status === "pending" ? "warn" : c.payment.status === "paid" || c.payment.status === "included" ? "good" : undefined} />
      <Pill label="Questionnaire" value={QUEST[c.questionnaire.status]} tone={c.questionnaire.status === "submitted" ? "good" : "warn"} />
      <Pill label="Report" value={REPORT[c.report.status]} tone={c.report.status === "published" ? "good" : undefined} />
    </div>
  );
}

/* ───────── booking ───────── */
export function BookAssessment({ user, tier, onBooked }: { user: AppUser; tier: string; onBooked?: () => void }) {
  const settings = useFinancialSettings();
  const cases = useFinancialCases();
  const military = user.userType === "veteran";
  const [type, setType] = useState<AssessmentType>(military ? "active_duty" : "personal");
  const [concerns, setConcerns] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [busy, setBusy] = useState(false);
  const year = localTodayISO().slice(0, 4);
  const used = cases.filter((c) => c.memberId === user.id && c.payment.status === "included" && c.createdAt.startsWith(year)).length;
  const price = bookingPrice(settings, type, tier, used);
  const taken = cases.filter((c) => ["requested", "confirmed"].includes(c.appointment.status)).map((c) => c.appointment);
  const slots = useMemo(() => openSlots(settings, localTodayISO(), taken, 14), [settings, taken]);
  const offered = ASSESSMENTS.filter((a) => settings.offerings.find((o) => o.type === a.type)?.enabled);

  const submit = async () => {
    const [date, time] = slot.split(" ");
    if (!date) return toast.error("Choose an appointment time.");
    setBusy(true);
    try {
      await financialService.book({ memberId: user.id, memberName: user.name, type, concerns, date, time, tier });
      toast.success("Assessment booked. Next: complete your questionnaire.");
      onBooked?.();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Book a Financial Snapshot assessment" subtitle={`A ${settings.appointmentMinutes}-minute virtual session with a Mission: SITREP staff member, followed by your written Financial Snapshot.`}>
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">Assessment type</legend>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {offered.map((a) => (
              <label key={a.type} className={cn("flex cursor-pointer gap-3 rounded-lg border bg-white p-3 text-sm transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring", type === a.type ? "border-olive-700 bg-olive-50" : "hover:bg-sand-50")}>
                <input type="radio" name="fin-type" value={a.type} checked={type === a.type} onChange={() => setType(a.type)} className="mt-1 accent-olive-700" />
                <span><span className="block font-semibold text-olive-950">{a.label}</span><span className="text-muted-foreground">{a.summary}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-olive-950">Top concerns (choose up to three)</legend>
          <div className="flex flex-wrap gap-2">
            {TOP_CONCERNS.map((c) => {
              const on = concerns.includes(c);
              return (
                <button key={c} type="button" aria-pressed={on} disabled={!on && concerns.length >= 3} onClick={() => setConcerns(on ? concerns.filter((x) => x !== c) : [...concerns, c])}
                  className={cn("min-h-9 rounded-full border px-3 text-sm transition-colors disabled:opacity-40", on ? "border-olive-700 bg-olive-700 text-white" : "bg-white hover:bg-sand-100")}>{c}</button>
              );
            })}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="fin-slot" className="text-sm font-medium text-olive-950">Appointment time</Label>
            <NativeSelect id="fin-slot" value={slot} onChange={(e) => setSlot(e.target.value)}>
              <option value="">Choose a time…</option>
              {slots.map((s) => <option key={`${s.date} ${s.time}`} value={`${s.date} ${s.time}`}>{formatDate(s.date)} · {formatTime(s.time)}</option>)}
            </NativeSelect>
            <p className="text-xs text-muted-foreground">Times shown in Eastern Time. Virtual meeting link is sent once confirmed.</p>
          </div>
          <div className="rounded-lg border bg-sand-50 p-3 text-sm">
            {!price.available ? <p>This assessment isn’t available right now.</p> : price.included ? (
              <p><span className="font-semibold text-olive-900">Included with your {tier} plan.</span> No payment needed.</p>
            ) : (
              <dl className="space-y-1">
                <div className="flex justify-between"><dt>Price</dt><dd className="tabular-nums">{money(price.regular)}</dd></div>
                {price.discount > 0 && <div className="flex justify-between text-olive-800"><dt>{tier} member discount</dt><dd className="tabular-nums">−{money(price.discount)}</dd></div>}
                <div className="flex justify-between border-t pt-1 font-semibold"><dt>You pay</dt><dd className="tabular-nums">{money(price.total)}</dd></div>
              </dl>
            )}
          </div>
        </div>
        <Button onClick={submit} disabled={busy || !price.available}>{busy ? <Loader2 className="animate-spin" /> : <CalendarClock />} Book assessment</Button>
      </div>
    </Panel>
  );
}

/* ───────── current booking card ───────── */
export function ActiveCase({ c, user, onQuestionnaire }: { c: SnapshotCase; user: AppUser; onQuestionnaire: () => void }) {
  const settings = useFinancialSettings();
  const cases = useFinancialCases();
  const [busy, setBusy] = useState<string | null>(null);
  const [resched, setResched] = useState(false);
  const [slot, setSlot] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const upcoming = ["requested", "confirmed"].includes(c.appointment.status);
  const [now] = useState(() => Date.now());
  const hrs = hoursUntil(c.appointment.date, c.appointment.time, now);
  const taken = cases.filter((x) => x.id !== c.id && ["requested", "confirmed"].includes(x.appointment.status)).map((x) => x.appointment);
  const slots = useMemo(() => openSlots(settings, localTodayISO(), taken, 14), [settings, taken]);
  const run = async (key: string, fn: () => Promise<unknown>, ok: string) => {
    setBusy(key);
    try { await fn(); toast.success(ok); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  };
  return (
    <Panel title={assessmentInfo(c.assessmentType).label} subtitle={`${formatDate(c.appointment.date)} · ${formatTime(c.appointment.time)}`}>
      <div className="space-y-4">
        <CaseStatus c={c} />
        {upcoming && c.questionnaire.status !== "submitted" && hrs < 24 && hrs > 0 && (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">Your appointment is less than 24 hours away. Please finish your questionnaire so your staff member can prepare.</p>
        )}
        <div className="flex flex-wrap gap-2">
          {c.payment.status === "pending" && upcoming && (
            <Button onClick={() => run("pay", () => financialService.pay(c.id, user.id), "Payment received (demo).")} disabled={!!busy}>
              {busy === "pay" ? <Loader2 className="animate-spin" /> : <CreditCard />} Pay {money(c.payment.amount)} <span className="text-xs opacity-80">(demo)</span>
            </Button>
          )}
          {c.questionnaire.status !== "submitted" && upcoming && <Button variant={c.payment.status === "pending" ? "outline" : "default"} onClick={onQuestionnaire}><FileText /> {c.questionnaire.status === "in_progress" ? "Continue questionnaire" : "Start questionnaire"}</Button>}
          {upcoming && <Button variant="outline" onClick={() => setResched((v) => !v)}>Reschedule</Button>}
          {upcoming && <Button variant="ghost" onClick={() => setConfirmCancel(true)}>Cancel</Button>}
        </div>
        {resched && (
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-60 space-y-1.5">
              <Label htmlFor={`rs-${c.id}`} className="text-sm font-medium">New time</Label>
              <NativeSelect id={`rs-${c.id}`} value={slot} onChange={(e) => setSlot(e.target.value)}><option value="">Choose…</option>{slots.map((s) => <option key={`${s.date} ${s.time}`} value={`${s.date} ${s.time}`}>{formatDate(s.date)} · {formatTime(s.time)}</option>)}</NativeSelect>
            </div>
            <Button disabled={!slot || !!busy} onClick={() => { const [d, t] = slot.split(" "); run("rs", () => financialService.reschedule(c.id, user.id, d, t), "Appointment rescheduled.").then(() => setResched(false)); }}>Save new time</Button>
          </div>
        )}
        {c.payment.status === "pending" && <p className="text-xs text-muted-foreground">Demo payment: no card is charged. In production this opens secure checkout.</p>}
      </div>
      <Dialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <DialogContent>
          <DialogHeader><DialogTitle>Cancel this appointment?</DialogTitle><DialogDescription>{c.payment.status === "paid" ? "Your payment will be refunded." : "You can book again any time."}</DialogDescription></DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmCancel(false)}>Keep it</Button>
            <Button variant="destructive" disabled={!!busy} onClick={() => run("cancel", () => financialService.cancel(c.id, user.id), "Appointment cancelled.").then(() => setConfirmCancel(false))}>Cancel appointment</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}

/* ───────── questionnaire ───────── */
export function Questionnaire({ c, user, onDone }: { c: SnapshotCase; user: AppUser; onDone: () => void }) {
  const [data, setData] = useState<FinancialData>(c.questionnaire.data);
  const sections = sectionsFor(c.assessmentType, hasMilitary(data) || assessmentInfo(c.assessmentType).military);
  const [step, setStep] = useState<SectionId>(sections[0]);
  const [consent, setConsent] = useState(!!c.questionnaire.consentAt);
  const [saveProfile, setSaveProfile] = useState(true);
  const [busy, setBusy] = useState(false);
  const idx = sections.indexOf(step);
  const missing = missingFields(data, c.assessmentType);
  const save = async (submit: boolean) => {
    setBusy(true);
    try {
      await financialService.saveQuestionnaire(c.id, user.id, data, { submit, consent, alsoSaveProfile: submit && saveProfile });
      toast.success(submit ? "Questionnaire submitted. Your staff member will review it before your appointment." : "Progress saved.");
      if (submit) onDone();
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Financial questionnaire" subtitle="Only questions that apply to your assessment are shown. Leave anything you don't know empty — empty is not the same as zero.">
      <div className="space-y-5">
        <nav aria-label="Questionnaire sections" className="flex flex-wrap gap-1.5">
          {sections.map((s, i) => (
            <button key={s} type="button" onClick={() => setStep(s)} aria-current={s === step ? "step" : undefined}
              className={cn("min-h-9 rounded-full border px-3 text-sm", s === step ? "border-olive-700 bg-olive-700 text-white" : "bg-white hover:bg-sand-100")}>{i + 1}. {SECTION_LABEL[s]}</button>
          ))}
        </nav>
        <section aria-label={SECTION_LABEL[step]}>
          <h3 className="mb-3 text-lg font-semibold text-olive-950">{SECTION_LABEL[step]}</h3>
          <DataSection section={step} value={data} onChange={setData} p="q" type={c.assessmentType} />
        </section>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
          <Button variant="outline" disabled={idx === 0} onClick={() => setStep(sections[idx - 1])}>Back</Button>
          {idx < sections.length - 1 && <Button onClick={() => setStep(sections[idx + 1])}>Next: {SECTION_LABEL[sections[idx + 1]]}</Button>}
        </div>
        <div className="space-y-3 rounded-lg border bg-sand-50 p-4">
          {missing.length > 0 && <p className="text-sm text-muted-foreground"><span className="font-medium text-olive-950">Still missing:</span> {missing.slice(0, 8).join(", ")}{missing.length > 8 ? "…" : ""}. You can still submit — staff will go over anything missing with you.</p>}
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={consent} onCheckedChange={(v) => setConsent(!!v)} className="mt-0.5" />I agree that Mission: SITREP may securely store these answers to prepare my Financial Snapshot. Only assigned staff can see them. Don’t enter account numbers, Social Security numbers or passwords.</label>
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={saveProfile} onCheckedChange={(v) => setSaveProfile(!!v)} className="mt-0.5" />Also save these numbers to my financial profile so I don’t have to enter them again.</label>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={busy} onClick={() => save(false)}>Save and finish later</Button>
            <Button disabled={busy} onClick={() => save(true)}>{busy && <Loader2 className="animate-spin" />} Submit questionnaire</Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}
