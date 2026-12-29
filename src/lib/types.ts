export type StudentStatus = "active" | "inactive" | "completed";
export type StudentGender = "female" | "male" | "other" | "prefer_not_to_say";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export type Student = {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  age: number | null;
  gender: StudentGender | null;
  address: string | null;
  group_id: string | null;
  program_id: string | null;
  registration_fee: number | null;
  training_fee: number | null;
  status: StudentStatus;
  enrolled_at: string;
  created_at?: string;
};

export type TrainingGroup = {
  id: string;
  group_code: string;
  name: string;
  training_day: "saturday" | "sunday";
  capacity: number;
  is_active: boolean;
  program_id: string | null;
};

export type TrainingSession = {
  id: string;
  group_id: string;
  lesson_id: string | null;
  session_date: string;
  starts_at: string | null;
  ends_at: string | null;
  notes: string | null;
};

export type PaymentType = "registration" | "training";
export type PaymentMethod = "cash" | "other";

export type Payment = {
  id: string;
  student_id: string;
  payment_type: PaymentType;
  amount: number;
  paid_at: string;
  payment_method: PaymentMethod | null;
  reference: string | null;
  notes: string | null;
  receipt_number: string | null;
  recorded_by: string | null;
  recorded_by_name: string | null;
  idempotency_key: string;
};

export type AttendanceRecord = {
  id: string;
  student_id: string;
  group_id: string;
  class_date: string;
  status: AttendanceStatus;
  notes: string | null;
};

export type StudentAttendanceRecord = AttendanceRecord & {
  group_name: string | null;
};

export type Program = {
  id: string;
  name: string;
  description: string | null;
  duration_months: number;
  start_date: string | null;
  end_date: string | null;
  registration_fee: number | null;
  training_fee: number | null;
  is_active: boolean;
};

export type ProgramModule = {
  id: string;
  program_id: string;
  title: string;
  description: string | null;
  position: number;
};