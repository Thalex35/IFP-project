import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: null }));

import {
  createPayment,
  createStudent,
  createTrainingGroup,
  findStudentByCode,
  getGroups,
  getGroupAttendance,
  getGroupById,
  getGroupSessions,
  getGroupStudents,
  getPaymentById,
  getPayments,
  getPrograms,
  getStudentAttendance,
  getStudentById,
  getUpcomingSessions,
  getStudentPayments,
  getStudents,
  updateStudent,
} from "@/lib/data";

describe("Supabase data access without configuration", () => {
  it("fails explicitly instead of returning fallback records or fake create results", async () => {
    const input = {
      first_name: "Test",
      last_name: "Student",
      email: null,
      phone: "+509 3700 0000",
      age: null,
      gender: null,
      address: null,
      group_id: null,
      program_id: null,
      registration_fee: null,
      training_fee: null,
      status: "active" as const,
      enrolled_at: "2026-12-28",
    };

    await expect(getStudents()).rejects.toThrow("Supabase is not configured");
    await expect(getGroups()).rejects.toThrow("Supabase is not configured");
    await expect(getGroupById("group-id")).rejects.toThrow("Supabase is not configured");
    await expect(getGroupStudents("group-id")).rejects.toThrow("Supabase is not configured");
    await expect(getGroupAttendance("group-id")).rejects.toThrow("Supabase is not configured");
    await expect(getGroupSessions("group-id")).rejects.toThrow("Supabase is not configured");
    await expect(getUpcomingSessions()).rejects.toThrow("Supabase is not configured");
    await expect(getPayments()).rejects.toThrow("Supabase is not configured");
    await expect(getPrograms()).rejects.toThrow("Supabase is not configured");
    await expect(getStudentById("student-id")).rejects.toThrow("Supabase is not configured");
    await expect(findStudentByCode("IFP-2027-0001")).rejects.toThrow("Supabase is not configured");
    await expect(getStudentPayments("student-id")).rejects.toThrow("Supabase is not configured");
    await expect(getStudentAttendance("student-id")).rejects.toThrow("Supabase is not configured");
    await expect(getPaymentById("payment-id")).rejects.toThrow("Supabase is not configured");
    await expect(createStudent(input)).rejects.toThrow("Supabase is not configured");
    await expect(createTrainingGroup({
      name: "Group",
      training_day: "saturday",
      capacity: 16,
      is_active: true,
      program_id: null,
    })).rejects.toThrow("Supabase is not configured");
    await expect(updateStudent("student-id", input)).rejects.toThrow("Supabase is not configured");
    await expect(createPayment({
      student_id: "student-id",
      payment_type: "registration",
      amount: 500,
      paid_at: "2026-12-28",
      payment_method: "cash",
      reference: null,
      notes: null,
      idempotency_key: "idempotency-key",
    })).rejects.toThrow("Supabase is not configured");
  });
});
