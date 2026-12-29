import { describe, expect, it } from "vitest";
import type { Program, Student, TrainingGroup } from "@/lib/types";
import {
  getAvailableSeats,
  getGroupStats,
  getGroupStatus,
  getProgramProgress,
  isAvailableForGroup,
  matchesStudentLookup,
  normalizeStudentLookup,
} from "@/lib/group-management";

const group: TrainingGroup = {
  id: "group-1",
  group_code: "IFP-GRP-0001",
  name: "Saturday group",
  training_day: "saturday",
  capacity: 2,
  is_active: true,
  program_id: "program-1",
};

const program: Program = {
  id: "program-1",
  name: "Office skills",
  description: null,
  duration_months: 4,
  start_date: "2027-02-06",
  end_date: "2027-06-06",
  registration_fee: 500,
  training_fee: 2500,
  is_active: true,
};

const student = (overrides: Partial<Student> = {}): Student => ({
  id: "student-1",
  student_code: "IFP-2027-0001",
  first_name: "Marie",
  last_name: "Joseph",
  email: null,
  phone: null,
  age: null,
  gender: null,
  address: null,
  group_id: null,
  program_id: "program-1",
  registration_fee: 500,
  training_fee: 2500,
  status: "active",
  enrolled_at: "2027-01-20",
  ...overrides,
});

describe("group management helpers", () => {
  it("normalizes code case, whitespace, and separators for student lookup", () => {
    expect(normalizeStudentLookup(" ifp 2027 - 0001 ")).toBe("IFP20270001");
    expect(matchesStudentLookup(student(), "ifp 2027 0001")).toBe(true);
    expect(matchesStudentLookup(student(), "marie jos")).toBe(true);
    expect(matchesStudentLookup(student(), "IFP-2027-9999")).toBe(false);
    expect(matchesStudentLookup(student(), " --- ")).toBe(false);
  });

  it("calculates capacity using active enrollments and only offers unassigned active students", () => {
    const roster = [
      student({ id: "enrolled", group_id: group.id }),
      student({ id: "inactive", status: "inactive" }),
    ];
    expect(getAvailableSeats(group, roster)).toBe(1);
    expect(isAvailableForGroup(student(), group, 1)).toBe(true);
    expect(isAvailableForGroup(student({ group_id: group.id }), group, 1)).toBe(false);
    expect(isAvailableForGroup(student({ group_id: "other-group" }), group, 1)).toBe(false);
    expect(isAvailableForGroup(student({ status: "inactive" }), group, 1)).toBe(false);
    expect(isAvailableForGroup(student(), group, 0)).toBe(false);
  });

  it("reports stats and group status from actual active records and program dates", () => {
    const fullGroup = { ...group, capacity: 1 };
    const stats = getGroupStats(
      [fullGroup, { ...group, id: "inactive-group", is_active: false }],
      [student({ group_id: fullGroup.id })],
    );
    expect(stats).toEqual({ totalGroups: 2, activeGroups: 1, enrolled: 1, available: 0 });
    expect(getGroupStatus(group, 0, program, "2027-01-01")).toBe("upcoming");
    expect(getGroupStatus(group, 2, program, "2027-03-01")).toBe("full");
    expect(getGroupStatus(group, 0, program, "2027-07-01")).toBe("completed");
    expect(getGroupStatus({ ...group, is_active: false }, 0, program)).toBe("inactive");
    expect(getProgramProgress(program, "2027-04-07")).toBe(50);
    expect(getProgramProgress(null)).toBeNull();
  });
});
