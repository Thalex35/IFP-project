import type { Program, Student, TrainingGroup } from "@/lib/types";

export type GroupStatus = "active" | "full" | "upcoming" | "completed" | "inactive";

export function normalizeStudentLookup(value: string): string {
  return value.normalize("NFKC").trim().toLocaleUpperCase().replace(/[\s-]+/g, "");
}

export function matchesStudentLookup(student: Student, query: string): boolean {
  const search = query.trim().toLocaleLowerCase();
  if (!search) return true;

  const name = `${student.first_name} ${student.last_name}`.toLocaleLowerCase();
  const codeSearch = normalizeStudentLookup(query);
  return name.includes(search) ||
    (codeSearch.length > 0 && normalizeStudentLookup(student.student_code).includes(codeSearch));
}

export function getActiveEnrollmentCount(groupId: string, students: Student[]): number {
  return students.filter((student) => student.group_id === groupId && student.status === "active").length;
}

export function getAvailableSeats(group: TrainingGroup, students: Student[]): number {
  return Math.max(0, group.capacity - getActiveEnrollmentCount(group.id, students));
}

export function getGroupStatus(
  group: TrainingGroup,
  activeEnrollments: number,
  program: Program | null,
  today = new Date().toISOString().slice(0, 10),
): GroupStatus {
  if (!group.is_active) return "inactive";
  if (program?.end_date && program.end_date < today) return "completed";
  if (program?.start_date && program.start_date > today) return "upcoming";
  if (activeEnrollments >= group.capacity) return "full";
  return "active";
}

export function getProgramProgress(program: Program | null, today = new Date().toISOString().slice(0, 10)): number | null {
  if (!program?.start_date || !program.end_date || program.end_date <= program.start_date) return null;
  const start = Date.parse(`${program.start_date}T00:00:00Z`);
  const end = Date.parse(`${program.end_date}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);
  if (![start, end, current].every(Number.isFinite)) return null;
  return Math.round(Math.max(0, Math.min(1, (current - start) / (end - start))) * 100);
}

export function getGroupStats(groups: TrainingGroup[], students: Student[]) {
  const activeGroups = groups.filter((group) => group.is_active);
  const enrolled = activeGroups.reduce(
    (total, group) => total + getActiveEnrollmentCount(group.id, students),
    0,
  );
  const available = activeGroups.reduce(
    (total, group) => total + getAvailableSeats(group, students),
    0,
  );
  return {
    totalGroups: groups.length,
    activeGroups: activeGroups.length,
    enrolled,
    available,
  };
}

export function isAvailableForGroup(student: Student, group: TrainingGroup, availableSeats: number): boolean {
  return student.status === "active" && student.group_id === null && availableSeats > 0 && group.is_active;
}
