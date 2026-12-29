import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, BookOpen, CalendarDays, Clock3, Plus,
  Search, UsersRound, X,
} from "lucide-react";
import { EmptyState, Panel } from "@/components/ui";
import {
  getGroupAttendance,
  getGroupById,
  getGroupSessions,
  getGroupStudents,
  getGroups,
  getPrograms,
  getStudents,
  updateStudentGroup,
} from "@/lib/data";
import {
  getActiveEnrollmentCount,
  getAvailableSeats,
  getGroupStatus,
  getProgramProgress,
  isAvailableForGroup,
  matchesStudentLookup,
} from "@/lib/group-management";
import { summarizeAttendance } from "@/lib/student-details";
import type {
  AttendanceRecord,
  Program,
  Student,
  TrainingGroup,
  TrainingSession,
} from "@/lib/types";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/groups/$groupId")({ component: GroupDetailsPage });

const groupStatusNames = {
  active: "Active",
  full: "Full",
  upcoming: "Upcoming",
  completed: "Completed",
  inactive: "Inactive",
} as const;

const groupStatusStyles = {
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  full: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  upcoming: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  completed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  inactive: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
} as const;

function GroupDetailsPage() {
  const { groupId } = useParams({ from: "/groups/$groupId" });
  const { role } = useAuth();
  const [group, setGroup] = useState<TrainingGroup | null>(null);
  const [allGroups, setAllGroups] = useState<TrainingGroup[]>([]);
  const [roster, setRoster] = useState<Student[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([
      getGroupById(groupId),
      getGroups(),
      getGroupStudents(groupId),
      getPrograms(),
      getGroupAttendance(groupId),
      getGroupSessions(groupId),
    ])
      .then(([nextGroup, nextGroups, nextRoster, nextPrograms, nextAttendance, nextSessions]) => {
        if (!active) return;
        setGroup(nextGroup);
        setAllGroups(nextGroups);
        setRoster(nextRoster);
        setPrograms(nextPrograms);
        setAttendance(nextAttendance);
        setSessions(nextSessions);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Unable to load this group.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [groupId]);

  const program = useMemo(
    () => programs.find((candidate) => candidate.id === group?.program_id) ?? null,
    [programs, group?.program_id],
  );
  const activeEnrollments = group ? getActiveEnrollmentCount(group.id, roster) : 0;
  const availableSeats = group ? getAvailableSeats(group, roster) : 0;
  const capacityProgress = group?.capacity ? Math.min(100, activeEnrollments / group.capacity * 100) : 0;
  const status = group ? getGroupStatus(group, activeEnrollments, program) : "inactive";
  const progress = getProgramProgress(program);
  const nextSession = useMemo(() => {
    if (!sessions.length) return null;
    const today = localDateValue();
    return sessions.find((session) => session.session_date >= today) ?? null;
  }, [sessions]);
  const groupNames = useMemo(() => new Map(allGroups.map((item) => [item.id, item.name])), [allGroups]);
  const attendanceByStudent = useMemo(() => {
    const byStudent = new Map<string, AttendanceRecord[]>();
    for (const record of attendance) {
      const current = byStudent.get(record.student_id) ?? [];
      current.push(record);
      byStudent.set(record.student_id, current);
    }
    return byStudent;
  }, [attendance]);

  async function enrollStudents(studentIds: string[]): Promise<{ enrolledIds: string[]; error: string | null }> {
    if (!group) return { enrolledIds: [], error: "This group is no longer available." };
    const enrolled: Student[] = [];
    for (const studentId of studentIds) {
      try {
        enrolled.push(await updateStudentGroup(studentId, group.id));
      } catch (cause: unknown) {
        setRoster((current) => mergeRoster(current, enrolled));
        const detail = cause instanceof Error ? cause.message : "Enrollment failed.";
        return {
          enrolledIds: enrolled.map((student) => student.id),
          error: enrolled.length
            ? `${enrolled.length} student(s) were enrolled. Stopped because: ${detail}`
            : detail,
        };
      }
    }
    setRoster((current) => mergeRoster(current, enrolled));
    setNotice({ tone: "success", message: `${enrolled.length} student(s) added to ${group.name}.` });
    return { enrolledIds: enrolled.map((student) => student.id), error: null };
  }

  if (loading) return <div className="py-12"><EmptyState title="Loading group" description="Fetching group details, students, and attendance."/></div>;
  if (error) return <div className="space-y-4"><Link to="/groups" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft size={16}/> Back to groups</Link><p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load group records: {error}</p></div>;
  if (!group) return <div className="space-y-4"><Link to="/groups" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft size={16}/> Back to groups</Link><Panel><EmptyState title="Group not found" description="This group may have been removed or you may not have permission to view it."/></Panel></div>;

  return <div className="min-w-0">
    <Link to="/groups" className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"><ArrowLeft size={15}/> Back to groups</Link>
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#159b95]">Group details</p>
        <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{group.name}</h1>
        <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{group.group_code} · {group.training_day === "saturday" ? "Saturday" : "Sunday"}{nextSession ? `, ${formatSessionTime(nextSession)}` : ""}</p>
      </div>
      {role && <button type="button" onClick={() => { setNotice(null); setAddOpen(true); }} disabled={!group.is_active || availableSeats === 0} title={availableSeats === 0 ? "This group has no available seats." : undefined} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><Plus size={15}/> Add students</button>}
    </div>
    {notice && <p role={notice.tone === "error" ? "alert" : "status"} className={`mb-4 rounded-lg border px-4 py-3 text-sm ${notice.tone === "error" ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200" : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"}`}>{notice.message}</p>}

    <div className="grid gap-4 xl:grid-cols-2">
      <Panel className="min-w-0">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">Group overview</h2>
        <div className="mt-5 flex items-end gap-2"><strong className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{activeEnrollments}</strong><span className="pb-1 text-[11px] text-slate-500 dark:text-slate-400">of {group.capacity} seats filled</span></div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${capacityProgress}%` }}/></div>
        <div className="mt-2 flex justify-between text-[10px] text-slate-400"><span>{availableSeats} seats available</span><span>{Math.round(capacityProgress)}%</span></div>
        <div className="mt-6 grid gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2">
          <Info label="Schedule" value={`${group.training_day === "saturday" ? "Saturday" : "Sunday"}${nextSession ? ` · ${formatSessionTime(nextSession)}` : " · Time not recorded"}`}/>
          <Info label="Training period" value={program ? formatPeriod(program) : "Program period not assigned"}/>
          <Info label="Status" value={<GroupStatusBadge status={status}/>}/>
          <Info label="Program progress" value={progress === null ? "Not available" : `${progress}% completed`}/>
        </div>
        {program && <p className="mt-4 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400"><BookOpen size={14}/>{program.name}</p>}
      </Panel>

      <Panel className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="text-sm font-bold text-slate-900 dark:text-white">Enrolled students</h2><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Students assigned to this group</p></div><span className="rounded-lg bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">{roster.length} students</span></div>
        {roster.length === 0 ? <EmptyState title="No students enrolled" description="Students assigned to this group will appear here."/> : <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {roster.map((student) => {
            const summary = summarizeAttendance((attendanceByStudent.get(student.id) ?? []).map((record) => ({ ...record, group_name: group.name })));
            const initials = `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase() || "—";
            return <Link key={student.id} to="/students/$studentId" params={{ studentId: student.id }} aria-label={`Open ${student.first_name} ${student.last_name}'s student details`} className="flex items-center gap-3 rounded-lg px-2 py-3 transition hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 dark:hover:bg-slate-800/60">
              <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">{initials}</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{student.first_name} {student.last_name}</span><span className="mt-1 block truncate text-[10px] text-slate-500 dark:text-slate-400">{student.student_code} · {summary.percentage}% attendance</span></span>
              <span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${student.status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>{student.status}</span>
              <ArrowRight size={14} className="shrink-0 text-slate-400"/>
            </Link>;
          })}
        </div>}
      </Panel>
    </div>
    {addOpen && <AddStudentsDialog
      group={group}
      groups={allGroups}
      roster={roster}
      onClose={() => setAddOpen(false)}
      onEnroll={enrollStudents}
    />}
  </div>;
}

function AddStudentsDialog({ group, groups, roster, onClose, onEnroll }: {
  group: TrainingGroup;
  groups: TrainingGroup[];
  roster: Student[];
  onClose: () => void;
  onEnroll: (studentIds: string[]) => Promise<{ enrolledIds: string[]; error: string | null }>;
}) {
  const [students, setStudents] = useState<Student[]>([]);
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const availableSeats = getAvailableSeats(group, roster);

  useEffect(() => {
    let active = true;
    getStudents()
      .then((records) => { if (active) setStudents(records); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load student records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const matches = useMemo(
    () => students.filter((student) => matchesStudentLookup(student, query)).slice(0, 100),
    [students, query],
  );

  function toggleStudent(student: Student, checked: boolean) {
    setSelectedIds((current) => checked
      ? current.length < availableSeats ? [...current, student.id] : current
      : current.filter((id) => id !== student.id));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || selectedIds.length === 0 || selectedIds.length > availableSeats) return;
    setSaving(true);
    setError(null);
    try {
      const result = await onEnroll(selectedIds);
      setSelectedIds((current) => current.filter((id) => !result.enrolledIds.includes(id)));
      setStudents((current) => current.map((student) =>
        result.enrolledIds.includes(student.id) ? { ...student, group_id: group.id } : student,
      ));
      if (result.error) {
        setError(result.error);
        return;
      }
      onClose();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Unable to enroll the selected students.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <form role="dialog" aria-modal="true" aria-labelledby="add-students-title" onSubmit={submit} className="flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#101e2e] sm:max-h-[90vh]">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6"><div><h2 id="add-students-title" className="text-lg font-bold text-slate-900 dark:text-white">Add students</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Search by student name or ID. {availableSeats} seats available.</p></div><button type="button" aria-label="Close add students form" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-200 p-2 text-slate-500 disabled:opacity-50 dark:border-slate-700"><X size={16}/></button></div>
      <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
        {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
        <label className="relative block"><Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><span className="sr-only">Search students by name or student ID</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or student ID…" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none focus:border-[#1dafa9] dark:border-slate-700 dark:bg-[#0b1522]"/></label>
        <div className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100 dark:divide-slate-800 dark:border-slate-800">
          {loading ? <div className="p-6"><EmptyState title="Loading students" description="Fetching current student records."/></div>
            : matches.length === 0 ? <div className="p-6"><EmptyState title="No matching students" description="Try another name or student ID."/></div>
            : matches.map((student) => {
              const isEnrolled = student.group_id === group.id;
              const otherGroup = student.group_id ? groups.find((candidate) => candidate.id === student.group_id) : null;
              const available = isAvailableForGroup(student, group, availableSeats);
              const selected = selectedIds.includes(student.id);
              const selectionLimitReached = selectedIds.length >= availableSeats && !selected;
              const disabled = (!available && !isEnrolled) || selectionLimitReached;
              const label = isEnrolled ? "Already enrolled" : otherGroup ? `Assigned to ${otherGroup.name}` : student.status !== "active" ? student.status : availableSeats === 0 ? "Group full" : "";
              return <label key={student.id} className={`flex items-center gap-3 px-3 py-3 ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"}`}>
                <input type="checkbox" checked={isEnrolled || selected} disabled={isEnrolled || disabled || saving} onChange={(event) => toggleStudent(student, event.target.checked)} className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"/>
                <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">{`${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-900 dark:text-white">{student.first_name} {student.last_name}</span><span className="mt-1 block truncate text-[10px] text-slate-500 dark:text-slate-400">{student.student_code}{student.phone ? ` · ${student.phone}` : ""}</span></span>
                <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">{label}</span>
              </label>;
            })}
        </div>
      </div>
      <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#101e2e] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">{selectedIds.length} selected · maximum {availableSeats}</span>
        <div className="flex flex-col-reverse gap-2 sm:flex-row"><button type="button" onClick={onClose} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200">Cancel</button><button type="submit" disabled={saving || loading || selectedIds.length === 0 || selectedIds.length > availableSeats} className="h-10 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">{saving ? "Adding…" : "Add selected students"}</button></div>
      </div>
    </form>
  </div>;
}

function mergeRoster(current: Student[], added: Student[]): Student[] {
  const byId = new Map(current.map((student) => [student.id, student]));
  for (const student of added) byId.set(student.id, student);
  return [...byId.values()].sort((a, b) => a.first_name.localeCompare(b.first_name) || a.last_name.localeCompare(b.last_name));
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return <div className="min-w-0"><p className="text-[10px] text-slate-400">{label}</p><div className="mt-1 text-xs font-semibold text-slate-800 dark:text-slate-200">{value}</div></div>;
}

function GroupStatusBadge({ status }: { status: keyof typeof groupStatusStyles }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${groupStatusStyles[status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{groupStatusNames[status]}</span>;
}

function formatSessionTime(session: TrainingSession): string {
  if (!session.starts_at && !session.ends_at) return "Time not set";
  return [session.starts_at?.slice(0, 5), session.ends_at?.slice(0, 5)].filter(Boolean).join("–");
}

function formatPeriod(program: Program): string {
  if (!program.start_date && !program.end_date) return "Dates not set";
  return `${program.start_date ? formatDate(program.start_date) : "—"} – ${program.end_date ? formatDate(program.end_date) : "—"}`;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date)
    : value;
}

function localDateValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
