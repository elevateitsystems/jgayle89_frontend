import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localDaysFromToday, localTodayISO } from "./date.ts";
import { withinAppointmentHours } from "../schemas/member.ts";

describe("local calendar day", () => {
  it("matches the machine's own date, not UTC", () => {
    const d = new Date();
    const expected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    assert.equal(localTodayISO(), expected);
  });
  it("moves forward by whole days", () => {
    assert.ok(localDaysFromToday(1) > localTodayISO());
    assert.ok(localDaysFromToday(-1) < localTodayISO());
  });
});

describe("appointment hours", () => {
  it("accepts the edges and rejects times outside them", () => {
    assert.equal(withinAppointmentHours("08:00"), true);
    assert.equal(withinAppointmentHours("18:00"), true);
    assert.equal(withinAppointmentHours("03:00"), false);
    assert.equal(withinAppointmentHours("18:01"), false);
  });
});
