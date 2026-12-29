import { supabase } from "@/lib/supabase";
import { normalizeStudentLookup } from "@/lib/group-management";
import type {
  AttendanceRecord,
  Payment,
  PaymentMethod,
  Program,
  ProgramModule,
  Student,
  StudentAttendanceRecord,
  TrainingGroup,
  TrainingSession,
} from "@/lib/types";

function requireSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured. Set the required environment variables before using student data.");
  }
  return supabase;
}

export async function getStudents(): Promise<Student[]> {
  const client = requireSupabase();
  const { data, error } = await client.from("students").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Student[];
}

export type StudentInsert = Omit<Student, "id" | "student_code" | "created_at">;
export type StudentUpdate = Pick<
  Student,
  "first_name" | "last_name" | "email" | "phone" | "age" | "gender" | "address" |
  "group_id" | "program_id" | "status" | "enrolled_at"
>;

export type TrainingGroupInsert = Pick<
  TrainingGroup,
  "name" | "training_day" | "capacity" | "is_active" | "program_id"
>;

export async function createStudent(input: StudentInsert): Promise<Student> {
  const client = requireSupabase();
  const { data, error } = await client.from("students").insert(input).select().single();
  if (error) throw error;
  return data as Student;
}

export async function getStudentById(studentId: string): Promise<Student | null> {
  const client = requireSupabase();
  const { data, error } = await client.from("students").select("*").eq("id", studentId).maybeSingle();
  if (error) throw error;
  return data as Student | null;
}

export async function findStudentByCode(studentCode: string): Promise<Student | null> {
  const lookup = normalizeStudentLookup(studentCode);
  if (!lookup) return null;
  const students = await getStudents();
  return students.find((student) => normalizeStudentLookup(student.student_code) === lookup) ?? null;
}

export async function updateStudent(studentId: string, input: StudentUpdate): Promise<Student> {
  const client = requireSupabase();
  const { data, error } = await client.from("students").update(input).eq("id", studentId).select().single();
  if (error) throw error;
  return data as Student;
}

export async function getGroups(): Promise<TrainingGroup[]> {
  const client = requireSupabase();
  const { data, error } = await client.from("training_groups").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as TrainingGroup[];
}

export async function getGroupById(groupId: string): Promise<TrainingGroup | null> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("training_groups")
    .select("*")
    .eq("id", groupId)
    .maybeSingle();
  if (error) throw error;
  return data as TrainingGroup | null;
}

export async function createTrainingGroup(input: TrainingGroupInsert): Promise<TrainingGroup> {
  const client = requireSupabase();
  const { data, error } = await client.from("training_groups").insert(input).select("*").single();
  if (error) throw error;
  return data as TrainingGroup;
}

export async function getGroupStudents(groupId: string): Promise<Student[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("students")
    .select("*")
    .eq("group_id", groupId)
    .order("first_name")
    .order("last_name");
  if (error) throw error;
  return (data ?? []) as Student[];
}

export async function updateStudentGroup(studentId: string, groupId: string): Promise<Student> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("students")
    .update({ group_id: groupId })
    .eq("id", studentId)
    .select("*")
    .single();
  if (error) throw error;
  return data as Student;
}

export async function getGroupAttendance(groupId: string): Promise<AttendanceRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("attendance")
    .select("*")
    .eq("group_id", groupId)
    .order("class_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as AttendanceRecord[];
}

export async function getGroupSessions(groupId: string): Promise<TrainingSession[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("class_sessions")
    .select("*")
    .eq("group_id", groupId)
    .order("session_date", { ascending: true });
  if (error) throw error;
  return (data ?? []) as TrainingSession[];
}

export async function getUpcomingSessions(limit = 5): Promise<TrainingSession[]> {
  const client = requireSupabase();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const { data, error } = await client
    .from("class_sessions")
    .select("*")
    .gte("session_date", today)
    .order("session_date")
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as TrainingSession[];
}

export async function getPrograms(): Promise<Program[]> {
  const client = requireSupabase();
  const { data, error } = await client.from("programs").select("*").order("created_at");
  if (error) throw error;
  return (data ?? []) as Program[];
}

export async function getProgramModules(): Promise<ProgramModule[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("program_modules")
    .select("*")
    .order("position");
  if (error) throw error;
  return (data ?? []) as ProgramModule[];
}

export async function getPayments(): Promise<Payment[]> {
  const client = requireSupabase();
  const { data, error } = await client.from("payments").select("*").order("paid_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payment[];
}

export async function getStudentPayments(studentId: string): Promise<Payment[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("payments")
    .select("*")
    .eq("student_id", studentId)
    .order("paid_at", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payment[];
}

export async function getPaymentById(paymentId: string): Promise<Payment | null> {
  const client = requireSupabase();
  const { data, error } = await client.from("payments").select("*").eq("id", paymentId).maybeSingle();
  if (error) throw error;
  return data as Payment | null;
}

export async function getStudentAttendance(studentId: string): Promise<AttendanceRecord[]> {
  const client = requireSupabase();
  const { data, error } = await client
    .from("attendance")
    .select("*")
    .eq("student_id", studentId)
    .order("class_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as AttendanceRecord[];
}

export type PaymentInsert = Pick<
  Payment,
  "student_id" | "payment_type" | "amount" | "paid_at" | "reference" | "notes" | "idempotency_key"
> & {
  payment_method: PaymentMethod;
};

export async function createPayment(input: PaymentInsert): Promise<Payment> {
  const client = requireSupabase();
  const { data, error } = await client.from("payments").insert(input).select("*").single();
  if (!error) return data as Payment;

  const { data: existing, error: lookupError } = await client
    .from("payments")
    .select("*")
    .eq("idempotency_key", input.idempotency_key)
    .maybeSingle();
  if (!lookupError && existing) return existing as Payment;
  throw error;
}

export async function getStudentAttendanceWithGroups(studentId: string): Promise<StudentAttendanceRecord[]> {
  const [attendance, groups] = await Promise.all([getStudentAttendance(studentId), getGroups()]);
  const groupNames = new Map(groups.map((group) => [group.id, group.name]));
  return attendance.map((record) => ({
    ...record,
    group_name: groupNames.get(record.group_id) ?? null,
  }));
}
