import type { Student, TrainingGroup, Payment, Program } from "@/lib/types";

export const demoGroups: TrainingGroup[] = [
  { id: "group-sat", name: "Groupe du samedi", training_day: "saturday", capacity: 16, is_active: true },
  { id: "group-sun", name: "Groupe du dimanche", training_day: "sunday", capacity: 16, is_active: true },
];

export const demoStudents: Student[] = [
  { id: "s1", student_code: "IFP-2027-001", first_name: "Marie", last_name: "Joseph", email: "marie@example.com", phone: "+509 3700 0001", group_id: "group-sat", status: "active", enrolled_at: "2027-01-20" },
  { id: "s2", student_code: "IFP-2027-002", first_name: "Jean", last_name: "Pierre", email: "jean@example.com", phone: "+509 3700 0002", group_id: "group-sun", status: "active", enrolled_at: "2027-01-21" },
  { id: "s3", student_code: "IFP-2027-003", first_name: "Esther", last_name: "Louis", email: "esther@example.com", phone: "+509 3700 0003", group_id: "group-sat", status: "active", enrolled_at: "2027-01-22" },
  { id: "s4", student_code: "IFP-2027-004", first_name: "David", last_name: "Charles", email: "david@example.com", phone: "+509 3700 0004", group_id: "group-sun", status: "inactive", enrolled_at: "2027-01-23" },
  { id: "s5", student_code: "IFP-2027-005", first_name: "Ruth", last_name: "Michel", email: "ruth@example.com", phone: "+509 3700 0005", group_id: "group-sat", status: "active", enrolled_at: "2027-01-24" },
];

export const demoPayments: Payment[] = [
  { id: "p1", student_id: "s1", payment_type: "registration", amount: 500, paid_at: "2027-01-20", reference: "REC-001", notes: null },
  { id: "p2", student_id: "s1", payment_type: "training", amount: 2500, paid_at: "2027-01-20", reference: "REC-002", notes: null },
  { id: "p3", student_id: "s2", payment_type: "registration", amount: 500, paid_at: "2027-01-21", reference: "REC-003", notes: null },
  { id: "p4", student_id: "s3", payment_type: "registration", amount: 500, paid_at: "2027-01-22", reference: "REC-004", notes: null },
];

export const demoProgram: Program = {
  id: "program-informatics",
  name: "Informatique et bureautique",
  description: "Formation pratique aux outils informatiques et bureautiques.",
  duration_months: 4,
  is_active: true,
};

export const formatHTG = (amount: number) =>
  new Intl.NumberFormat("fr-HT", { style: "currency", currency: "HTG", maximumFractionDigits: 0 }).format(amount);

export const getGroupName = (id: string | null) =>
  demoGroups.find((group) => group.id === id)?.name ?? "Non assigné";
