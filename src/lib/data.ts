import { supabase } from "@/lib/supabase";
import { demoStudents, demoGroups, demoPayments } from "@/lib/demo-data";
import type { Student, TrainingGroup, Payment } from "@/lib/types";

export async function getStudents(): Promise<Student[]> {
  if (!supabase) return demoStudents;
  const { data, error } = await supabase.from("students").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Student[];
}

export async function createStudent(input: Omit<Student, "id" | "student_code" | "created_at">) {
  if (!supabase) {
    const nextNumber = demoStudents.length + 1;
    const created: Student = {
      ...input,
      id: `demo-${Date.now()}`,
      student_code: `IFP-2027-${String(nextNumber).padStart(3, "0")}`,
    };
    demoStudents.unshift(created);
    return created;
  }
  const { data, error } = await supabase.from("students").insert(input).select().single();
  if (error) throw error;
  return data as Student;
}

export async function getGroups(): Promise<TrainingGroup[]> {
  if (!supabase) return demoGroups;
  const { data, error } = await supabase.from("training_groups").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as TrainingGroup[];
}

export async function getPayments(): Promise<Payment[]> {
  if (!supabase) return demoPayments;
  const { data, error } = await supabase.from("payments").select("*").order("paid_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payment[];
}
