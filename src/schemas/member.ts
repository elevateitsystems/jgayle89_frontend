import { z } from "zod";

/** Hours members can request. NOTE: not specified in the requirements — confirm with the client. */
export const APPOINTMENT_HOURS = { from: "08:00", to: "18:00", label: "8:00 AM – 6:00 PM" } as const;
export const withinAppointmentHours = (time: string) => time >= APPOINTMENT_HOURS.from && time <= APPOINTMENT_HOURS.to;

export const appointmentSchema = z.object({
  topic: z.string().min(1, "Choose a topic"),
  mode: z.enum(["phone", "video", "in_person"], { error: "Choose how you'd like to meet" }),
  date: z.string().min(1, "Choose a date"),
  time: z.string().min(1, "Choose a time").refine((v) => !v || withinAppointmentHours(v), `Choose a time between ${APPOINTMENT_HOURS.label}`),
  notes: z.string().trim().max(500, "Keep notes under 500 characters"),
});
export type AppointmentFormValues = z.infer<typeof appointmentSchema>;

export const APPOINTMENT_TOPICS = [
  "Benefit assistance",
  "Freebies & discounts assistance",
  "Benefits review",
  "Career coaching",
  "Financial planning",
  "Service follow-up",
  "Business owner Q&A",
  "Something else",
] as const;
