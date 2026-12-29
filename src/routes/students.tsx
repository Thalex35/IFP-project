import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  Copy, MoreHorizontal, Plus, Printer, Search, SlidersHorizontal, UserRoundPlus, X,
} from "lucide-react";
import { formatHTG } from "@/lib/format";
import { createStudent, getGroups, getPayments, getStudents } from "@/lib/data";
import {
  createEmptyStudentForm,
  calculateStudentBalance,
  filterStudents,
  getAvailableGroups,
  saveAndRefreshStudent,
  toStudentInsert,
  validateStudentForm,
  type StudentBalanceFilter,
  type StudentFormErrors,
  type StudentFormField,
  type StudentFormValues,
  type StudentStatusFilter,
} from "@/lib/student-management";
import type { Payment, Student, StudentGender, StudentStatus, TrainingGroup } from "@/lib/types";
import { EmptyState, Panel } from "@/components/ui";

export const Route = createFileRoute("/students")({ component: StudentsPage });

type Notice = { tone: "success" | "error"; message: string };

const fieldClass = "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#1dafa9] focus:ring-2 focus:ring-[#1dafa9]/15 disabled:bg-slate-100 dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-100 dark:disabled:bg-slate-800";
const labelClass = "block text-xs font-medium text-slate-600 dark:text-slate-300";
const statusLabels: Record<StudentStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  completed: "Completed",
};
const genderLabels: Record<StudentGender, string> = {
  female: "Female",
  male: "Male",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};

function StudentsPage() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname === "/students" ? <StudentsDirectory/> : <Outlet/>;
}

function StudentsDirectory() {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([]);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StudentStatusFilter>("all");
  const [balanceFilter, setBalanceFilter] = useState<StudentBalanceFilter>("all");
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<StudentFormValues>(() => createEmptyStudentForm());
  const [formErrors, setFormErrors] = useState<StudentFormErrors>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [activeActionStudentId, setActiveActionStudentId] = useState<string | null>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const fullNameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    setDataLoading(true);
    setDataError(null);
    Promise.all([getStudents(), getGroups(), getPayments()])
      .then(([nextStudents, nextGroups, nextPayments]) => {
        if (!active) return;
        setStudents(nextStudents);
        setGroups(nextGroups);
        setPayments(nextPayments);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setStudents([]);
        setGroups([]);
        setPayments([]);
        setDataError(cause instanceof Error ? cause.message : "Unable to load student records.");
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!formOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    fullNameRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) setFormOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [formOpen, saving]);

  const availableGroups = useMemo(() => getAvailableGroups(groups, students), [groups, students]);
  const filteredStudents = useMemo(() => filterStudents(students, payments, {
    query,
    groupId: groupFilter,
    status: statusFilter,
    balance: balanceFilter,
  }), [students, payments, query, groupFilter, statusFilter, balanceFilter]);

  function updateField<K extends keyof StudentFormValues>(field: K, value: StudentFormValues[K]) {
    setForm((current) => ({ ...current, [field]: value }));
    setFormErrors((current) => {
      const next = { ...current };
      delete next[field];
      delete next.form;
      return next;
    });
  }

  function openForm() {
    setForm({
      ...createEmptyStudentForm(),
      groupId: availableGroups[0]?.id ?? "",
    });
    setFormErrors({});
    setNotice(null);
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setForm(createEmptyStudentForm());
    setFormErrors({});
  }

  function showFormError(field: StudentFormField, message: string) {
    setFormErrors({ [field]: message });
  }

  async function submitStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const errors = validateStudentForm(form, availableGroups);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    savingRef.current = true;
    setSaving(true);
    setNotice(null);
    const input = toStudentInsert(form);
    try {
      const result = await saveAndRefreshStudent(input, createStudent, getStudents);
      setStudents((current) => result.students ?? [result.student, ...current]);
      setNotice({
        tone: result.refreshError ? "error" : "success",
        message: result.refreshError
          ? "Student was saved, but the list could not be refreshed. Reload the page to confirm the latest records."
          : "Student created successfully.",
      });

      setFormOpen(false);
      setForm(createEmptyStudentForm());
      setFormErrors({});
    } catch (cause: unknown) {
      const message = cause instanceof Error ? cause.message : "Unable to save this student.";
      const field = /group|capacity|full|unavailable/i.test(message) ? "groupId" : "form";
      showFormError(field, message);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function copyStudentCode(student: Student) {
    setActiveActionStudentId(null);
    try {
      await navigator.clipboard.writeText(student.student_code);
      setNotice({ tone: "success", message: `Student ID ${student.student_code} copied.` });
    } catch {
      setNotice({ tone: "error", message: "Could not copy the student ID. Check clipboard permissions and try again." });
    }
  }

  const activeFilterCount = Number(groupFilter !== "") + Number(statusFilter !== "all") + Number(balanceFilter !== "all");

  return (
    <div className="min-w-0">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.18em] text-[#159b95]">Student Management</p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Students</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">Manage student records, enrollments, and balances.</p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-[#101e2e] dark:text-slate-200 dark:hover:bg-slate-800">
            <Printer size={15}/> Print
          </button>
          <button ref={addButtonRef} type="button" onClick={openForm} disabled={dataLoading} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            <Plus size={15}/> Add student
          </button>
        </div>
      </div>

      {notice && <div role={notice.tone === "error" ? "alert" : "status"} className={`mb-4 rounded-lg border px-4 py-3 text-sm ${notice.tone === "error" ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200" : "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200"}`}>{notice.message}</div>}
      {dataError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
          <span>Could not load student records: {dataError}</span>
          <button type="button" onClick={() => setReloadToken((token) => token + 1)} className="rounded-md border border-rose-300 px-3 py-1.5 text-xs font-semibold hover:bg-rose-100 dark:border-rose-800 dark:hover:bg-rose-900">Try again</button>
        </div>
      )}

      <Panel className="min-w-0 p-0">
        <div className="border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">Student directory</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {dataLoading ? "Loading student records…" : `Showing ${filteredStudents.length} of ${students.length} students`}
              </p>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_170px_155px_auto]">
            <label className="relative block min-w-0">
              <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
              <span className="sr-only">Search by name or student ID</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by name or student ID…" className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs outline-none transition placeholder:text-slate-400 focus:border-[#1dafa9] focus:ring-2 focus:ring-[#1dafa9]/15 dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-100"/>
            </label>
            <label className="sr-only" htmlFor="student-group-filter">Filter by group</label>
            <select id="student-group-filter" value={groupFilter} onChange={(event) => setGroupFilter(event.target.value)} className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600 outline-none focus:border-[#1dafa9] dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-200">
              <option value="">All groups</option>
              <option value="unassigned">Unassigned</option>
              {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
            <label className="sr-only" htmlFor="student-status-filter">Filter by enrollment status</label>
            <select id="student-status-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StudentStatusFilter)} className="h-10 min-w-0 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600 outline-none focus:border-[#1dafa9] dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-200">
              <option value="all">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button type="button" aria-expanded={moreFiltersOpen} aria-controls="student-extra-filters" onClick={() => setMoreFiltersOpen((open) => !open)} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-200 dark:hover:bg-slate-800">
              <SlidersHorizontal size={14}/> More filters{activeFilterCount > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[9px] text-white">{activeFilterCount}</span>}
            </button>
          </div>
          {moreFiltersOpen && (
            <div id="student-extra-filters" className="mt-3 flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
              <label className="min-w-[180px] text-xs font-medium text-slate-600 dark:text-slate-300">
                Balance
                <select value={balanceFilter} onChange={(event) => setBalanceFilter(event.target.value as StudentBalanceFilter)} className="mt-1.5 h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-slate-700 dark:bg-[#0b1522]">
                  <option value="all">Any balance</option>
                  <option value="outstanding">Outstanding balance</option>
                  <option value="paid">Paid in full</option>
                </select>
              </label>
              <button type="button" onClick={() => { setGroupFilter(""); setStatusFilter("all"); setBalanceFilter("all"); }} className="h-9 rounded-lg px-3 text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40">Clear filters</button>
            </div>
          )}
        </div>

        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left">
            <caption className="sr-only">Student records including contact details, group, enrollment status, and remaining balance</caption>
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-900/30">
                <th scope="col" className="px-4 py-3">Student</th>
                <th scope="col" className="px-4 py-3">Contact</th>
                <th scope="col" className="px-4 py-3">Age / Gender</th>
                <th scope="col" className="px-4 py-3">Group</th>
                <th scope="col" className="px-4 py-3">Registration</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3 text-right">Balance</th>
                <th scope="col" className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {!dataLoading && !dataError && filteredStudents.map((student) => {
                const balance = calculateStudentBalance(student, payments);
                const fullName = `${student.first_name} ${student.last_name}`;
                const initials = `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase();
                return (
                  <tr
                    key={student.id}
                    role="link"
                    tabIndex={0}
                    aria-label={`Open ${fullName}'s student details`}
                    onClick={() => void navigate({ to: "/students/$studentId", params: { studentId: student.id } })}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        void navigate({ to: "/students/$studentId", params: { studentId: student.id } });
                      }
                    }}
                    className="cursor-pointer text-xs text-slate-700 transition hover:bg-slate-50/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-blue-600 dark:text-slate-200 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3">
                      <div className="flex min-w-44 items-center gap-3">
                        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-blue-50 text-[10px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300">{initials || "—"}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900 dark:text-white">{fullName}</span>
                          <Link
                            to="/students/$studentId"
                            params={{ studentId: student.id }}
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => event.stopPropagation()}
                            className="mt-0.5 block text-[10px] text-blue-700 underline-offset-2 hover:underline dark:text-blue-300"
                          >
                            {student.student_code || "—"}
                          </Link>
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="block whitespace-nowrap">{student.phone || "—"}</span>
                      <span className="mt-0.5 block max-w-48 truncate text-[10px] text-slate-400">{student.email || "—"}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500 dark:text-slate-400">
                      {student.age ? `${student.age}` : "—"} / {student.gender ? genderLabels[student.gender] : "—"}
                    </td>
                    <td className="px-4 py-3">
                      {groups.find((group) => group.id === student.group_id)?.name ?? (student.group_id ? "Unavailable group" : "Unassigned")}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-500 dark:text-slate-400">{formatRegistrationDate(student.enrolled_at)}</td>
                    <td className="px-4 py-3"><StudentStatusBadge status={student.status}/></td>
                    <td className={`whitespace-nowrap px-4 py-3 text-right font-semibold ${balance === null ? "text-slate-400" : balance > 0 ? "text-rose-600 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"}`}>{balance === null ? "No fee schedule" : formatHTG(balance)}</td>
                    <td className="relative px-4 py-3 text-right">
                      <button type="button" aria-label={`Actions for ${fullName}`} aria-expanded={activeActionStudentId === student.id} onClick={(event) => { event.stopPropagation(); setActiveActionStudentId((id) => id === student.id ? null : student.id); }} onKeyDown={(event) => event.stopPropagation()} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
                        <MoreHorizontal size={16}/>
                      </button>
                      {activeActionStudentId === student.id && (
                        <div className="absolute right-4 top-12 z-10 w-44 rounded-lg border border-slate-200 bg-white p-1 text-left shadow-lg dark:border-slate-700 dark:bg-[#101e2e]" onClick={(event) => event.stopPropagation()}>
                          <button type="button" onClick={() => void copyStudentCode(student)} onKeyDown={(event) => event.stopPropagation()} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"><Copy size={14}/> Copy student ID</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {dataLoading && <div className="p-8"><EmptyState title="Loading students" description="Fetching student records and payment information."/></div>}
          {!dataLoading && !dataError && filteredStudents.length === 0 && <div className="p-8"><EmptyState title="No students found" description="Adjust your search or filters, or add a student."/></div>}
        </div>
      </Panel>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 print:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget) closeForm(); }}>
          <form role="dialog" aria-modal="true" aria-labelledby="student-form-title" noValidate onSubmit={submitStudent} className="flex max-h-[95dvh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#101e2e] sm:max-h-[90vh] sm:max-w-2xl">
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-7">
              <div>
                <h2 id="student-form-title" className="text-lg font-bold text-slate-900 dark:text-white">Register new student</h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Create a student record and assign enrollment details.</p>
              </div>
              <button type="button" aria-label="Close registration form" onClick={closeForm} disabled={saving} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><X size={17}/></button>
            </div>

            <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
              {formErrors.form && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{formErrors.form}</p>}

              <section aria-labelledby="personal-info-heading">
                <div className="mb-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <h3 id="personal-info-heading" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Personal information</h3>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="student-full-name" label="Full name" required error={formErrors.fullName} className="sm:col-span-2">
                    <input ref={fullNameRef} id="student-full-name" autoComplete="name" required value={form.fullName} onChange={(event) => updateField("fullName", event.target.value)} placeholder="Enter student's full name" className={fieldClass} aria-invalid={Boolean(formErrors.fullName)} aria-describedby={formErrors.fullName ? "student-full-name-error" : undefined}/>
                  </FormField>
                  <FormField id="student-phone" label="Phone number" required error={formErrors.phone}>
                    <input id="student-phone" type="tel" autoComplete="tel" required value={form.phone} onChange={(event) => updateField("phone", event.target.value)} placeholder="+509 00 00 0000" className={fieldClass} aria-invalid={Boolean(formErrors.phone)} aria-describedby={formErrors.phone ? "student-phone-error" : undefined}/>
                  </FormField>
                  <FormField id="student-email" label="Email address" error={formErrors.email}>
                    <input id="student-email" type="email" autoComplete="email" value={form.email} onChange={(event) => updateField("email", event.target.value)} placeholder="student@email.com" className={fieldClass} aria-invalid={Boolean(formErrors.email)} aria-describedby={formErrors.email ? "student-email-error" : undefined}/>
                  </FormField>
                  <FormField id="student-age" label="Age" error={formErrors.age}>
                    <input id="student-age" type="number" min="1" max="120" step="1" inputMode="numeric" value={form.age} onChange={(event) => updateField("age", event.target.value)} placeholder="Age" className={fieldClass} aria-invalid={Boolean(formErrors.age)} aria-describedby={formErrors.age ? "student-age-error" : undefined}/>
                  </FormField>
                  <FormField id="student-gender" label="Gender" error={formErrors.gender}>
                    <select id="student-gender" value={form.gender} onChange={(event) => updateField("gender", event.target.value as StudentGender | "")} className={fieldClass} aria-invalid={Boolean(formErrors.gender)} aria-describedby={formErrors.gender ? "student-gender-error" : undefined}>
                      <option value="">Select gender</option>
                      {Object.entries(genderLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </FormField>
                  <FormField id="student-address" label="Address" className="sm:col-span-2">
                    <input id="student-address" autoComplete="street-address" value={form.address} onChange={(event) => updateField("address", event.target.value)} placeholder="Street, city" className={fieldClass}/>
                  </FormField>
                </div>
              </section>

              <section aria-labelledby="enrollment-info-heading">
                <div className="mb-4 border-b border-slate-100 pb-2 dark:border-slate-800">
                  <h3 id="enrollment-info-heading" className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">Enrollment information</h3>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField id="student-registration-date" label="Registration date" required error={formErrors.enrolledAt}>
                    <input id="student-registration-date" type="date" value={form.enrolledAt} onChange={(event) => updateField("enrolledAt", event.target.value)} className={fieldClass} aria-invalid={Boolean(formErrors.enrolledAt)} aria-describedby={formErrors.enrolledAt ? "student-registration-date-error" : undefined}/>
                  </FormField>
                  <FormField id="student-group" label="Assigned group" error={formErrors.groupId}>
                    <select id="student-group" value={form.groupId} onChange={(event) => updateField("groupId", event.target.value)} className={fieldClass} aria-invalid={Boolean(formErrors.groupId)} aria-describedby={formErrors.groupId ? "student-group-error" : undefined}>
                      <option value="">Unassigned</option>
                      {availableGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                    </select>
                    {availableGroups.length === 0 && <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300">No active groups have capacity right now. The student can be saved without a group.</p>}
                  </FormField>
                  <FormField id="student-status" label="Enrollment status" required error={formErrors.status}>
                    <select id="student-status" value={form.status} onChange={(event) => updateField("status", event.target.value as StudentStatus)} className={fieldClass} aria-invalid={Boolean(formErrors.status)} aria-describedby={formErrors.status ? "student-status-error" : undefined}>
                      {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </FormField>
                </div>
              </section>
            </div>

            <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#101e2e] sm:flex-row sm:justify-end sm:px-7">
              <button type="button" onClick={closeForm} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
              <button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-wait disabled:opacity-60">
                {saving ? <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true"/> Creating…</> : <><UserRoundPlus size={15}/> Create student</>}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function FormField({
  id,
  label,
  required = false,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>{label}{required && <span className="ml-1 text-rose-600" aria-hidden="true">*</span>}{required && <span className="sr-only"> required</span>}</label>
      {children}
      {error && <p id={`${id}-error`} className="mt-1.5 text-[11px] text-rose-700 dark:text-rose-300">{error}</p>}
    </div>
  );
}

function StudentStatusBadge({ status }: { status: StudentStatus }) {
  const appearance: Record<StudentStatus, string> = {
    active: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
    inactive: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
    completed: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${appearance[status]}`}><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current"/>{statusLabels[status]}</span>;
}

function formatRegistrationDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (!Number.isFinite(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date);
}
