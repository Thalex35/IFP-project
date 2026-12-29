import { describe, expect, it, vi } from "vitest";
import type { Payment, Program, Student, TrainingGroup } from "@/lib/types";
import {
  calculateStudentBalance,
  createEmptyStudentForm,
  filterStudents,
  getAvailableGroups,
  saveAndRefreshStudent,
  toStudentInsert,
  validateStudentForm,
  type StudentFormValues,
} from "@/lib/student-management";

const program: Program = {
  id: "program-1",
  name: "Program",
  description: null,
  duration_months: 4,
  start_date: "2027-02-06",
  end_date: "2027-06-06",
  registration_fee: 500,
  training_fee: 2500,
  is_active: true,
};

const groups: TrainingGroup[] = [
  { id: "group-sat", group_code: "IFP-GRP-0001", name: "Saturday group", training_day: "saturday", capacity: 16, is_active: true, program_id: program.id },
  { id: "group-sun", group_code: "IFP-GRP-0002", name: "Sunday group", training_day: "sunday", capacity: 16, is_active: true, program_id: program.id },
];

const sampleStudent: Student = {
  id: "student-1",
  student_code: "IFP-2027-0001",
  first_name: "Marie",
  last_name: "Joseph",
  email: null,
  phone: "+509 3700 0001",
  age: null,
  gender: null,
  address: null,
  group_id: "group-sat",
  program_id: program.id,
  registration_fee: program.registration_fee,
  training_fee: program.training_fee,
  status: "active",
  enrolled_at: "2027-01-20",
};

const sampleForm: StudentFormValues = {
  ...createEmptyStudentForm("2026-12-28"),
  fullName: "Marie Joseph",
  phone: "+509 3700 0001",
};

const payment = (id: string, amount: number): Payment => ({
  id,
  student_id: sampleStudent.id,
  payment_type: "registration",
  amount,
  paid_at: "2027-01-20",
  payment_method: "cash",
  reference: null,
  notes: null,
  receipt_number: `IFP-2027-${id}`,
  recorded_by: null,
  recorded_by_name: null,
  idempotency_key: id,
});

describe("student management helpers", () => {
  it("accepts required fields while optional personal information can be blank", () => {
    expect(validateStudentForm(sampleForm, groups)).toEqual({});
    expect(toStudentInsert(sampleForm)).toMatchObject({
      first_name: "Marie",
      last_name: "Joseph",
      email: null,
      age: null,
      gender: null,
      address: null,
    });
  });

  it("reports missing required fields and invalid optional values", () => {
    const errors = validateStudentForm({
      ...sampleForm,
      fullName: "Marie",
      phone: " ",
      email: "not-an-email",
      age: "18.5",
    }, groups);

    expect(errors.fullName).toBeTruthy();
    expect(errors.phone).toBeTruthy();
    expect(errors.email).toBeTruthy();
    expect(errors.age).toBeTruthy();
  });

  it("rejects unavailable group assignments and includes valid optional fields in the insert", () => {
    const form = {
      ...sampleForm,
      age: "28",
      gender: "female" as const,
      address: "Rue 4, Port-au-Prince",
      groupId: "inactive-group",
    };
    expect(validateStudentForm(form, groups).groupId).toBeTruthy();

    const insert = toStudentInsert({ ...form, groupId: "group-sat" });
    expect(validateStudentForm({ ...form, groupId: "group-sat" }, groups)).toEqual({});
    expect(insert).toMatchObject({
      first_name: "Marie",
      last_name: "Joseph",
      age: 28,
      gender: "female",
      address: "Rue 4, Port-au-Prince",
      group_id: "group-sat",
    });
  });

  it("offers only active groups with remaining capacity", () => {
    const fullGroup: TrainingGroup = { ...groups[0], capacity: 1 };
    const inactiveGroup: TrainingGroup = { ...groups[1], is_active: false };
    expect(getAvailableGroups([fullGroup, inactiveGroup], [sampleStudent])).toEqual([]);
  });

  it("filters by name, student code, group, status, and outstanding balance", () => {
    const otherStudent = { ...sampleStudent, id: "student-2", student_code: "IFP-2027-0002", status: "inactive" as const };
    const students = [sampleStudent, otherStudent];
    expect(filterStudents(students, [], { query: "ifp-2027-0002", groupId: "", status: "all", balance: "all" })).toEqual([otherStudent]);
    expect(filterStudents(students, [], { query: "", groupId: "group-sat", status: "active", balance: "outstanding" })).toEqual([sampleStudent]);
    expect(filterStudents(students, [payment("p1", 3000)], { query: "", groupId: "", status: "all", balance: "paid" })).toEqual([sampleStudent]);
  });

  it("calculates remaining fees from recorded payments without going below zero", () => {
    expect(calculateStudentBalance(sampleStudent, [payment("p1", 500)])).toBe(2500);
    expect(calculateStudentBalance(sampleStudent, [payment("p1", 3500)])).toBe(0);
    expect(calculateStudentBalance({ ...sampleStudent, program_id: null, registration_fee: null, training_fee: null }, [])).toBeNull();
  });

  it("refreshes the list only after a successful create and preserves create failures", async () => {
    const created = sampleStudent;
    const save = vi.fn(async () => created);
    const refresh = vi.fn(async () => [created]);
    const result = await saveAndRefreshStudent(toStudentInsert(sampleForm), save, refresh);
    expect(result.students).toEqual([created]);
    expect(save).toHaveBeenCalledOnce();
    expect(refresh).toHaveBeenCalledOnce();

    const failedSave = vi.fn(async () => { throw new Error("permission denied"); });
    const unusedRefresh = vi.fn(async () => [created]);
    await expect(saveAndRefreshStudent(toStudentInsert(sampleForm), failedSave, unusedRefresh))
      .rejects.toThrow("permission denied");
    expect(unusedRefresh).not.toHaveBeenCalled();
  });

  it("returns the saved student if list refresh fails after creation", async () => {
    const created = sampleStudent;
    const refreshError = new Error("refresh failed");
    const result = await saveAndRefreshStudent(
      toStudentInsert(sampleForm),
      async () => created,
      async () => { throw refreshError; },
    );

    expect(result.student).toBe(created);
    expect(result.students).toBeNull();
    expect(result.refreshError).toBe(refreshError);
  });
});
