import { describe, expect, it } from "vitest";
import type { Payment, Student, StudentAttendanceRecord } from "@/lib/types";
import {
  calculateBalanceAfterPayment,
  filterAttendance,
  summarizeAttendance,
  summarizeStudentFinancials,
  validatePaymentForm,
  type PaymentFormValues,
} from "@/lib/student-details";

const student: Student = {
  id: "student-1",
  student_code: "IFP-2027-0001",
  first_name: "Marie",
  last_name: "Joseph",
  email: null,
  phone: null,
  age: null,
  gender: null,
  address: null,
  group_id: "group-1",
  program_id: "program-1",
  registration_fee: 500,
  training_fee: 2500,
  status: "active",
  enrolled_at: "2027-01-20",
};

const payment = (id: string, type: Payment["payment_type"], amount: number): Payment => ({
  id,
  student_id: student.id,
  payment_type: type,
  amount,
  paid_at: "2027-02-01",
  payment_method: "cash",
  reference: null,
  notes: null,
  receipt_number: `IFP-2027-${id}`,
  recorded_by: null,
  recorded_by_name: null,
  idempotency_key: id,
});

const form: PaymentFormValues = {
  paymentType: "training",
  amount: "500",
  paidAt: "2027-02-01",
  paymentMethod: "cash",
  reference: "",
  notes: "",
};
const attendance: StudentAttendanceRecord[] = [
  { id: "a1", student_id: "student-1", group_id: "g1", group_name: "Saturday", class_date: "2027-02-06", status: "present", notes: null },
  { id: "a2", student_id: "student-1", group_id: "g1", group_name: "Saturday", class_date: "2027-02-13", status: "absent", notes: null },
  { id: "a3", student_id: "student-1", group_id: "g1", group_name: "Saturday", class_date: "2027-02-20", status: "late", notes: null },
];

describe("student detail financial and attendance helpers", () => {
  it("calculates totals and remaining balance from the assigned program and its payments", () => {
    const summary = summarizeStudentFinancials(student, [
      payment("p1", "registration", 500),
      payment("p2", "training", 500),
      { ...payment("p3", "training", 2000), student_id: "another-student" },
    ]);

    expect(summary).toMatchObject({
      totalCost: 3000,
      totalPaid: 1000,
      registrationRemaining: 0,
      trainingRemaining: 2000,
      balance: 2000,
    });
    expect(calculateBalanceAfterPayment(summary, "500")).toBe(1500);
    expect(summarizeStudentFinancials(null, [])).toBeNull();
  });

  it("rejects zero, fractional, invalid-date, and over-category payments", () => {
    expect(validatePaymentForm({ ...form, amount: "0" }, student, []).amount).toBeTruthy();
    expect(validatePaymentForm({ ...form, amount: "1.5" }, student, []).amount).toBeTruthy();
    expect(validatePaymentForm({ ...form, paidAt: "2027-02-31" }, student, []).paidAt).toBeTruthy();
    expect(validatePaymentForm(form, student, [payment("p1", "training", 2200)]).amount).toBeTruthy();
    expect(validatePaymentForm(form, null, []).amount).toContain("fee schedule");
  });

  it("accepts valid payment entries and keeps optional details optional", () => {
    expect(validatePaymentForm(form, student, [payment("p1", "training", 1000)])).toEqual({});
  });

  it("summarizes and filters real attendance statuses by date and status", () => {
    expect(summarizeAttendance(attendance)).toEqual({ present: 1, absent: 1, total: 3, percentage: 33 });
    expect(filterAttendance(attendance, { from: "2027-02-13", to: "", status: "absent" }))
      .toEqual([attendance[1]]);
  });
});
