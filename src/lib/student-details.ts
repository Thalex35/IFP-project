import type {
  AttendanceStatus,
  Payment,
  PaymentType,
  Student,
  StudentAttendanceRecord,
} from "@/lib/types";

export type FinancialSummary = {
  totalCost: number;
  registrationFee: number;
  trainingFee: number;
  totalPaid: number;
  registrationPaid: number;
  trainingPaid: number;
  registrationRemaining: number;
  trainingRemaining: number;
  balance: number;
};

export type PaymentFormValues = {
  paymentType: PaymentType;
  amount: string;
  paidAt: string;
  paymentMethod: "cash" | "other";
  reference: string;
  notes: string;
};

export type PaymentFormErrors = Partial<Record<keyof PaymentFormValues, string>>;

export type AttendanceFilters = {
  from: string;
  to: string;
  status: AttendanceStatus | "all";
};

export function summarizeStudentFinancials(student: Student | null, payments: Payment[]): FinancialSummary | null {
  if (!student || !student.program_id ||
      !Number.isInteger(student.registration_fee) || student.registration_fee === null || student.registration_fee < 0 ||
      !Number.isInteger(student.training_fee) || student.training_fee === null || student.training_fee < 0) {
    return null;
  }
  const registrationPaid = sumPayments(student.id, payments, "registration");
  const trainingPaid = sumPayments(student.id, payments, "training");
  const registrationRemaining = Math.max(0, student.registration_fee - registrationPaid);
  const trainingRemaining = Math.max(0, student.training_fee - trainingPaid);
  const totalCost = student.registration_fee + student.training_fee;
  const totalPaid = registrationPaid + trainingPaid;

  return {
    totalCost,
    registrationFee: student.registration_fee,
    trainingFee: student.training_fee,
    totalPaid,
    registrationPaid,
    trainingPaid,
    registrationRemaining,
    trainingRemaining,
    balance: Math.max(0, totalCost - totalPaid),
  };
}

export function calculateBalanceAfterPayment(
  summary: FinancialSummary | null,
  amount: string,
): number | null {
  if (!summary) return null;
  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount)) return summary.balance;
  return summary.balance - parsedAmount;
}

export function validatePaymentForm(
  form: PaymentFormValues,
  student: Student | null,
  payments: Payment[],
): PaymentFormErrors {
  const errors: PaymentFormErrors = {};
  const amount = Number(form.amount);
  if (!form.amount.trim() || !Number.isInteger(amount) || amount <= 0) {
    errors.amount = "Enter a whole amount greater than zero.";
  }
  if (!isValidDateValue(form.paidAt)) errors.paidAt = "Choose a valid payment date.";
  if (form.paymentType !== "registration" && form.paymentType !== "training") {
    errors.paymentType = "Choose a supported payment type.";
  }
  if (form.paymentMethod !== "cash" && form.paymentMethod !== "other") {
    errors.paymentMethod = "Choose a supported payment method.";
  }
  if (!student || !student.program_id ||
      !Number.isInteger(student.registration_fee) || student.registration_fee === null ||
      !Number.isInteger(student.training_fee) || student.training_fee === null) {
    errors.amount = "A program and fee schedule must be assigned before recording a payment.";
  } else if (Number.isInteger(amount) && amount > 0) {
    const alreadyPaid = sumPayments(student.id, payments, form.paymentType);
    const fee = form.paymentType === "registration" ? student.registration_fee : student.training_fee;
    if (alreadyPaid + amount > fee) {
      errors.amount = "This payment exceeds the remaining amount for the selected fee.";
    }
  }
  return errors;
}

export function summarizeAttendance(records: StudentAttendanceRecord[]) {
  const present = records.filter((record) => record.status === "present").length;
  const absent = records.filter((record) => record.status === "absent").length;
  const total = records.length;
  return {
    present,
    absent,
    total,
    percentage: total === 0 ? 0 : Math.round((present / total) * 100),
  };
}

export function filterAttendance(
  records: StudentAttendanceRecord[],
  filters: AttendanceFilters,
): StudentAttendanceRecord[] {
  return records.filter((record) =>
    (!filters.from || record.class_date >= filters.from) &&
    (!filters.to || record.class_date <= filters.to) &&
    (filters.status === "all" || record.status === filters.status),
  );
}

function sumPayments(studentId: string, payments: Payment[], paymentType: PaymentType): number {
  return payments.reduce(
    (total, payment) => payment.student_id === studentId && payment.payment_type === paymentType
      ? total + Number(payment.amount)
      : total,
    0,
  );
}

function isValidDateValue(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}
