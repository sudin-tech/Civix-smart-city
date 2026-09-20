import { describe, expect, it } from "vitest";

import { categoryGuess, subcategoryLabel } from "@/utils/categories";
import {
  PRIORITY_STYLES,
  STATUS_LABEL,
  capitalize,
  formatDate,
  formatSlaRemaining,
  formatSeconds,
  slugToLabel,
  weatherCodeLabel,
} from "@/utils/format";
import { roleName } from "@/utils/roles";

describe("format helpers", () => {
  it("handles nullish dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(undefined)).toBe("—");
  });

  it("formats a timestamp", () => {
    expect(formatDate("2026-09-19T10:30:00")).toBe("Sep 19, 2026");
  });

  it("formats seconds into human durations", () => {
    expect(formatSeconds(0)).toBe("—");
    expect(formatSeconds(-5)).toBe("—");
    expect(formatSeconds(7200)).toBe("2h 0m");
    expect(formatSeconds(900)).toBe("15m");
    expect(formatSeconds(181440)).toBe("2.1 days");
    expect(formatSeconds(20)).toBe("1m"); // rounds up to a minute minimum
  });

  it("capitalizes single words and slug labels", () => {
    expect(capitalize("waste")).toBe("Waste");
    expect(slugToLabel("WATER_DRAINAGE")).toBe("Water Drainage");
    expect(slugToLabel("illegal_dumping")).toBe("Illegal Dumping");
  });

  it("labels weather codes with fallback", () => {
    expect(weatherCodeLabel(63)).toBe("Rain");
    expect(weatherCodeLabel(0)).toBe("Clear sky");
    expect(weatherCodeLabel(999)).toBe("Unknown conditions");
  });

  it("describes SLA state", () => {
    expect(formatSlaRemaining(null, false)).toBe("No SLA");
    expect(formatSlaRemaining("2026-01-01T00:00:00", true)).toMatch(/^Overdue by/);
    const far = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    expect(formatSlaRemaining(far, false)).toMatch(/m remaining$/);
  });

  it("exposes all priority and status style keys", () => {
    for (const level of ["CRITICAL", "HIGH", "MEDIUM", "LOW"]) {
      expect(PRIORITY_STYLES[level]).toBeTruthy();
    }
    for (const status of [
      "REPORTED", "ASSIGNED", "ACCEPTED", "IN_PROGRESS",
      "RESOLVED", "VERIFIED", "REASSIGNMENT_REQUESTED", "REJECTED", "CANCELLED",
    ]) {
      expect(STATUS_LABEL[status]).toBeTruthy();
    }
  });
});

describe("role + category labels", () => {
  it("maps roles to friendly names", () => {
    expect(roleName("ADMIN")).toBe("Municipal operator");
    expect(roleName("TEAM_MEMBER")).toBe("Field team");
    expect(roleName("CITIZEN")).toBe("Citizen");
    expect(roleName("BANANA")).toBe("Citizen");
  });

  it("maps categories and subcategories", () => {
    expect(categoryGuess("WASTE")).toBe("Waste & Illegal Dumping");
    expect(categoryGuess("NOT_A_CATEGORY")).toBe("Not A Category");
    expect(subcategoryLabel("Illegal dumping")).toBe("Illegal dumping");
    expect(subcategoryLabel(null)).toBe("");
  });
});