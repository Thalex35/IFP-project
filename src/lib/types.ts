export type StudentStatus = "active" | "inactive" | "completed";
export type AttendanceStatus = "present" | "absent" | "late" | "excused";

export type Student = {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  group_id: string | null;
  status: StudentStatus;
  enrolled_at: string;
  created_at?: string;
};

export type TrainingGroup = {
  id: string;
  name: string;
  training_day: "saturday" | "sunday";
  capacity: number;
  is_active: boolean;
};

export type Payment = {
  id: string;
  student_id: string;
  payment_type: "registration" | "training";
  amount: number;
  paid_at: string;
  reference: string | null;
  notes: string | null;
};

export type AttendanceRecord = {
  id: string;
  student_id: string;
  group_id: string;
  class_date: string;
  status: AttendanceStatus;
  notes: string | null;
};

export type Program = {
  id: string;
  name: string;
  description: string | null;
  duration_months: number;
  is_active: boolean;
};