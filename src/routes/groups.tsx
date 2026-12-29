import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight, BookOpen, CalendarDays, Clock3, GraduationCap, Plus,
  UsersRound, X,
} from "lucide-react";
import { EmptyState, PageHeading, Panel } from "@/components/ui";
import { createTrainingGroup, getGroups, getPrograms, getStudents, getUpcomingSessions } from "@/lib/data";
import { getActiveEnrollmentCount, getAvailableSeats, getGroupStats, getGroupStatus } from "@/lib/group-management";
import type { Program, Student, TrainingGroup, TrainingSession } from "@/lib/types";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/groups")({ component: GroupsRoute });

const accents = [
  { icon: "bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-300", bar: "bg-blue-600" },
  { icon: "bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-300", bar: "bg-teal-500" },
  { icon: "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300", bar: "bg-violet-500" },
  { icon: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300", bar: "bg-amber-500" },
];

const statusStyles = {
  active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  full: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  upcoming: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  completed: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  inactive: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
} as const;

const statusLabels = {
  active: "Active",
  full: "Full",
  upcoming: "Upcoming",
  completed: "Completed",
  inactive: "Inactive",
} as const;

function GroupsRoute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname === "/groups" ? <GroupsOverview/> : <Outlet/>;
}

function GroupsOverview() {
  const { role } = useAuth();
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getGroups(), getStudents(), getPrograms(), getUpcomingSessions(100)])
      .then(([nextGroups, nextStudents, nextPrograms, nextSessions]) => {
        if (!active) return;
        setGroups(nextGroups);
        setStudents(nextStudents);
        setPrograms(nextPrograms);
        setSessions(nextSessions);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load training groups.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const stats = getGroupStats(groups, students);
  const programById = useMemo(() => new Map(programs.map((program) => [program.id, program])), [programs]);
  const sessionByGroup = useMemo(() => {
    const result = new Map<string, TrainingSession>();
    for (const session of sessions) {
      if (!result.has(session.group_id)) result.set(session.group_id, session);
    }
    return result;
  }, [sessions]);

  function onGroupCreated(group: TrainingGroup) {
    setGroups((current) => [...current, group].sort((a, b) => a.name.localeCompare(b.name)));
  }

  return <div className="min-w-0">
    <PageHeading
      title="Groups"
      description="Create cohorts, monitor capacity, and track training progress."
      action={role === "admin" ? <button type="button" onClick={() => setCreateOpen(true)} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"><Plus size={15}/> Create group</button> : undefined}
    />
    {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200"><span>Could not load group records: {error}</span><button type="button" onClick={() => window.location.reload()} className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100 dark:border-rose-800 dark:hover:bg-rose-900">Reload</button></div>}

    <Panel className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4">
      <Stat label="Total groups" value={loading || error ? "—" : stats.totalGroups}/>
      <Stat label="Active groups" value={loading || error ? "—" : stats.activeGroups}/>
      <Stat label="Enrolled seats" value={loading || error ? "—" : stats.enrolled}/>
      <Stat label="Available seats" value={loading || error ? "—" : stats.available}/>
    </Panel>

    {loading ? <Panel><EmptyState title="Loading groups" description="Fetching groups and current enrollments."/></Panel>
      : error ? null
      : groups.length === 0 ? <Panel><EmptyState title="No groups yet" description={role === "admin" ? "Create a group to begin organizing student enrollments." : "Groups created by an administrator will appear here."}/></Panel>
      : <div className="grid gap-4 lg:grid-cols-2">
        {groups.map((group, index) => {
          const accent = accents[index % accents.length];
          const enrolled = getActiveEnrollmentCount(group.id, students);
          const available = getAvailableSeats(group, students);
          const program = group.program_id ? programById.get(group.program_id) ?? null : null;
          const status = getGroupStatus(group, enrolled, program);
          const percentage = group.capacity > 0 ? Math.min(100, (enrolled / group.capacity) * 100) : 0;
          const session = sessionByGroup.get(group.id);
          return <Link
            key={group.id}
            to="/groups/$groupId"
            params={{ groupId: group.id }}
            aria-label={`View group ${group.name}`}
            className="group block min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_3px_rgba(16,36,59,.04)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-800 dark:bg-[#101e2e] dark:hover:border-blue-800 sm:p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <span className={`grid h-10 w-10 place-items-center rounded-xl ${accent.icon}`}><GraduationCap size={19}/></span>
              <GroupStatusBadge status={status}/>
            </div>
            <div className="mt-4 min-w-0">
              <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">{group.name}</h2>
              <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{group.group_code}{program ? ` · ${program.name}` : ""}</p>
            </div>
            <div className="mt-4 grid gap-2 border-y border-slate-100 py-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:grid-cols-2">
              <span className="flex items-center gap-2"><CalendarDays size={14}/>{group.training_day === "saturday" ? "Saturday" : "Sunday"}</span>
              <span className="flex items-center gap-2"><Clock3 size={14}/>{session ? formatSessionTime(session) : "No session time recorded"}</span>
              <span className="flex items-center gap-2 sm:col-span-2"><BookOpen size={14}/>{program ? formatPeriod(program) : "Program period not assigned"}</span>
            </div>
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between gap-3 text-[10px]">
                <span className="font-medium text-slate-500 dark:text-slate-400">Capacity</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{enrolled}/{group.capacity} students</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full rounded-full transition-all ${accent.bar}`} style={{ width: `${percentage}%` }}/></div>
              <div className="mt-2 flex items-center justify-between gap-3 text-[10px]">
                <span className="text-slate-400">{available} {available === 1 ? "seat" : "seats"} available</span>
                <span className="inline-flex items-center gap-1 font-semibold text-blue-700 group-hover:underline dark:text-blue-300">View group <ArrowRight size={13}/></span>
              </div>
            </div>
          </Link>;
        })}
      </div>}
    {createOpen && <CreateGroupDialog programs={programs} onClose={() => setCreateOpen(false)} onCreated={onGroupCreated}/>}
  </div>;
}

function CreateGroupDialog({ programs, onClose, onCreated }: {
  programs: Program[];
  onClose: () => void;
  onCreated: (group: TrainingGroup) => void;
}) {
  const [name, setName] = useState("");
  const [day, setDay] = useState<TrainingGroup["training_day"]>("saturday");
  const [capacity, setCapacity] = useState("");
  const [programId, setProgramId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    const parsedCapacity = Number(capacity);
    if (!cleanName || !Number.isInteger(parsedCapacity) || parsedCapacity < 1) {
      setError("Enter a group name and a positive whole-number capacity.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await createTrainingGroup({
        name: cleanName,
        training_day: day,
        capacity: parsedCapacity,
        is_active: true,
        program_id: programId || null,
      });
      onCreated(created);
      onClose();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Unable to create the group.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <form role="dialog" aria-modal="true" aria-labelledby="create-group-title" onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl dark:bg-[#101e2e] sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div><h2 id="create-group-title" className="text-lg font-bold text-slate-900 dark:text-white">Create group</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Set the group schedule, capacity, and program.</p></div>
        <button type="button" aria-label="Close create group form" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-200 p-2 text-slate-500 disabled:opacity-50 dark:border-slate-700"><X size={16}/></button>
      </div>
      {error && <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{error}</p>}
      <div className="space-y-4">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Group name<input autoFocus required value={name} onChange={(event) => setName(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#1dafa9] dark:border-slate-700 dark:bg-[#0b1522]"/></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Training day<select value={day} onChange={(event) => setDay(event.target.value as TrainingGroup["training_day"])} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#0b1522]"><option value="saturday">Saturday</option><option value="sunday">Sunday</option></select></label>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Maximum capacity<input type="number" min="1" step="1" required value={capacity} onChange={(event) => setCapacity(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#0b1522]"/></label>
        </div>
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Program<select value={programId} onChange={(event) => setProgramId(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-[#0b1522]"><option value="">No program assigned</option>{programs.filter((program) => program.is_active).map((program) => <option key={program.id} value={program.id}>{program.name}</option>)}</select></label>
      </div>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onClose} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-200">Cancel</button>
        <button type="submit" disabled={saving} className="h-10 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white disabled:opacity-60">{saving ? "Creating…" : "Create group"}</button>
      </div>
    </form>
  </div>;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="flex min-w-[130px] items-center gap-2 border-r border-slate-200 pr-5 last:border-0 dark:border-slate-700"><strong className="text-sm text-slate-900 dark:text-white">{value}</strong><span className="text-[10px] text-slate-500 dark:text-slate-400">{label}</span></div>;
}

function GroupStatusBadge({ status }: { status: keyof typeof statusStyles }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[status]}`}><span className="h-1.5 w-1.5 rounded-full bg-current"/>{statusLabels[status]}</span>;
}

function formatSessionTime(session: TrainingSession): string {
  if (!session.starts_at && !session.ends_at) return "Time not set";
  return [session.starts_at?.slice(0, 5), session.ends_at?.slice(0, 5)].filter(Boolean).join("–");
}

function formatPeriod(program: Program): string {
  if (!program.start_date && !program.end_date) return program.name;
  return `${program.start_date ? formatDate(program.start_date) : "—"} – ${program.end_date ? formatDate(program.end_date) : "—"}`;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date)
    : value;
}
