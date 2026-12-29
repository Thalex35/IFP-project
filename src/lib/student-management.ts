import type { StudentInsert } from "@/lib/data";
import type { Payment, Student, StudentGender, StudentStatus, TrainingGroup } from "@/lib/types";

export type StudentFormValues = {
  fullName: string;
  phone: string;
  email: string;
  age: string;
  gender: StudentGender | "";
  address: string;
  enrolledAt: string;
  groupId: string;
  status: StudentStatus;
};

export type StudentFormField = keyof StudentFormValues | "form";
export type StudentFormErrors = Partial<Record<StudentFormField, string>>;
export type StudentStatusFilter = StudentStatus | "all";
export type StudentBalanceFilter = "all" | "outstanding" | "paid";

export function getLocalDateValue(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createEmptyStudentForm(today = getLocalDateValue()): StudentFormValues {
  return {
    fullName: "",
    phone: "",
    email: "",
    age: "",
    gender: "",
    address: "",
    enrolledAt: today,
    groupId: "",
    status: "active",
  };
}

export function getAvailableGroups(groups: TrainingGroup[], students: Student[]): TrainingGroup[] {
  const activeEnrollmentCounts = new Map<string, number>();
  for (const student of students) {
    if (student.status === "active" && student.group_id) {
      activeEnrollmentCounts.set(student.group_id, (activeEnrollmentCounts.get(student.group_id) ?? 0) + 1);
    }
  }

  return groups.filter((group) =>
    group.is_active && (activeEnrollmentCounts.get(group.id) ?? 0) < group.capacity,
  );
}

export function calculateStudentBalance(student: Student, payments: Payment[]): number | null {
  if (!student.program_id ||
      !Number.isInteger(student.registration_fee) || student.registration_fee === null ||
      !Number.isInteger(student.training_fee) || student.training_fee === null) {
    return null;
  }
  const totalPaid = payments.reduce(
    (total, payment) => payment.student_id === student.id ? total + Number(payment.amount) : total,
    0,
  );
  return Math.max(0, student.registration_fee + student.training_fee - totalPaid);
}

export function filterStudents(
  students: Student[],
  payments: Payment[],
  filters: {
    query: string;
    groupId: string;
    status: StudentStatusFilter;
    balance: StudentBalanceFilter;
  },
): Student[] {
  const query = filters.query.trim().toLocaleLowerCase();
  return students.filter((student) => {
    const fullName = `${student.first_name} ${student.last_name}`.toLocaleLowerCase();
    const matchesQuery = !query ||
      fullName.includes(query) ||
      student.student_code.toLocaleLowerCase().includes(query);
    const matchesGroup = !filters.groupId ||
      student.group_id === (filters.groupId === "unassigned" ? null : filters.groupId);
    const matchesStatus = filters.status === "all" || student.status === filters.status;
    const balance = calculateStudentBalance(student, payments);
    const matchesBalance = filters.balance === "all" ||
      (filters.balance === "outstanding" ? balance !== null && balance > 0 : balance === 0);
    return matchesQuery && matchesGroup && matchesStatus && matchesBalance;
  });
}

export function validateStudentForm(
  form: StudentFormValues,
  availableGroups: TrainingGroup[],
): StudentFormErrors {
  const errors: StudentFormErrors = {};
  const nameParts = form.fullName.trim().split(/\s+/).filter(Boolean);

  if (!form.fullName.trim()) {
    errors.fullName = "Enter the student's full name.";
  } else if (nameParts.length < 2) {
    errors.fullName = "Enter both a first name and a last name.";
  }
  if (!form.phone.trim()) errors.phone = "Enter a phone number.";
  if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  if (form.age.trim()) {
    const age = Number(form.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) {
      errors.age = "Enter an age between 1 and 120.";
    }
  }
  if (!isValidDateValue(form.enrolledAt)) errors.enrolledAt = "Choose a valid registration date.";
  if (form.groupId && !availableGroups.some((group) => group.id === form.groupId)) {
    errors.groupId = "Choose an active group with available capacity.";
  }
  if (!["active", "inactive", "completed"].includes(form.status)) {
    errors.status = "Choose a valid enrollment status.";
  }
  if (form.gender && !["female", "male", "other", "prefer_not_to_say"].includes(form.gender)) {
    errors.gender = "Choose a valid gender option.";
  }

  return errors;
}

function isValidDateValue(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function toStudentInsert(form: StudentFormValues): StudentInsert {
  const nameParts = form.fullName.trim().split(/\s+/).filter(Boolean);
  const lastName = nameParts.pop() ?? "";
  return {
    first_name: nameParts.join(" "),
    last_name: lastName,
    email: form.email.trim() || null,
    phone: form.phone.trim(),
    age: form.age.trim() ? Number(form.age) : null,
    gender: form.gender || null,
    address: form.address.trim() || null,
    group_id: form.groupId || null,
    program_id: null,
    registration_fee: null,
    training_fee: null,
    status: form.status,
    enrolled_at: form.enrolledAt,
  };
}

export async function saveAndRefreshStudent(
  input: StudentInsert,
  save: (student: StudentInsert) => Promise<Student>,
  refresh: () => Promise<Student[]>,
): Promise<{ student: Student; students: Student[] | null; refreshError: unknown | null }> {
  const student = await save(input);
  try {
    return { student, students: await refresh(), refreshError: null };
  } catch (refreshError) {
    return { student, students: null, refreshError };
  }
}
