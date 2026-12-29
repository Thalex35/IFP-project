import { createFileRoute, Link, useNavigate, useParams } from "@tanstack/react-router";
import {
  ArrowLeft, CalendarDays, Check, CircleDollarSign, Clock3, CreditCard,
  FileText, Mail, MapPin, Pencil, Phone, Printer, ReceiptText, UserRound, UsersRound, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Panel, EmptyState } from "@/components/ui";
import {
  createPayment,
  getGroups,
  getPrograms,
  getStudentAttendanceWithGroups,
  getStudentById,
  getStudentPayments,
  getStudents,
  updateStudent,
  type PaymentInsert,
  type StudentUpdate,
} from "@/lib/data";
import { formatHTG } from "@/lib/format";
import {
  calculateBalanceAfterPayment,
  filterAttendance,
  summarizeAttendance,
  summarizeStudentFinancials,
  validatePaymentForm,
  type AttendanceFilters,
  type PaymentFormErrors,
  type PaymentFormValues,
} from "@/lib/student-details";
import { getLocalDateValue } from "@/lib/student-management";
import type {
  AttendanceStatus,
  Payment,
  Program,
  Student,
  StudentAttendanceRecord,
  StudentGender,
  StudentStatus,
  TrainingGroup,
} from "@/lib/types";

export const Route = createFileRoute("/students/$studentId")({ component: StudentDetailsPage });

const fieldClass = "mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#1dafa9] focus:ring-2 focus:ring-[#1dafa9]/15 disabled:bg-slate-100 dark:border-slate-700 dark:bg-[#0b1522] dark:text-slate-100 dark:disabled:bg-slate-800";
const statusNames: Record<StudentStatus, string> = { active: "Active", inactive: "Inactive", completed: "Completed" };
const genderNames: Record<StudentGender, string> = {
  female: "Female",
  male: "Male",
  other: "Other",
  prefer_not_to_say: "Prefer not to say",
};
const attendanceNames: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};
const paymentTypeNames = { registration: "Registration fee", training: "Training / course fee" } as const;

type DetailTab = "overview" | "attendance" | "payments" | "financial";

function StudentDetailsPage() {
  const { studentId } = useParams({ from: "/students/$studentId" });
  const navigate = useNavigate();
  const [student, setStudent] = useState<Student | null>(null);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attendance, setAttendance] = useState<StudentAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [attendanceFilters, setAttendanceFilters] = useState<AttendanceFilters>({
    from: "",
    to: "",
    status: "all",
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      getStudentById(studentId),
      getGroups(),
      getPrograms(),
      getStudentPayments(studentId),
      getStudentAttendanceWithGroups(studentId),
    ])
      .then(([nextStudent, nextGroups, nextPrograms, nextPayments, nextAttendance]) => {
        if (!active) return;
        setStudent(nextStudent);
        setGroups(nextGroups);
        setPrograms(nextPrograms);
        setPayments(nextPayments);
        setAttendance(nextAttendance);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setStudent(null);
        setGroups([]);
        setPrograms([]);
        setPayments([]);
        setAttendance([]);
        setLoadError(cause instanceof Error ? cause.message : "Unable to load this student.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [studentId]);

  const program = useMemo(
    () => programs.find((candidate) => candidate.id === student?.program_id) ?? null,
    [programs, student?.program_id],
  );
  const groupName = groups.find((group) => group.id === student?.group_id)?.name ?? null;
  const financials = summarizeStudentFinancials(student, payments);
  const attendanceSummary = summarizeAttendance(attendance);
  const filteredAttendance = filterAttendance(attendance, attendanceFilters);

  async function handleStudentUpdate(input: StudentUpdate) {
    if (!student) return;
    const updated = await updateStudent(student.id, input);
    setStudent(updated);
    setEditOpen(false);
    setNotice("Student information updated.");
  }

  function onPaymentRecorded(payment: Payment) {
    if (payment.student_id === student?.id) {
      setPayments((current) => [payment, ...current.filter((item) => item.id !== payment.id)]);
    }
  }

  if (loading) {
    return <div className="py-12"><EmptyState title="Loading student profile" description="Loading profile, attendance, and financial records."/></div>;
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <Link to="/students" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft size={16}/> Back to students</Link>
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
          Could not load this student’s real records: {loadError}. No sample profile is being displayed.
        </div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="space-y-4">
        <Link to="/students" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300"><ArrowLeft size={16}/> Back to students</Link>
        <Panel><EmptyState title="Student not found" description="The student record may have been removed or you may not have permission to view it."/></Panel>
      </div>
    );
  }

  const fullName = `${student.first_name} ${student.last_name}`;
  const initials = `${student.first_name[0] ?? ""}${student.last_name[0] ?? ""}`.toUpperCase();
  const tabs: { id: DetailTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "attendance", label: "Attendance history" },
    { id: "payments", label: "Payment history" },
    { id: "financial", label: "Financial summary" },
  ];

  return (
    <div className="min-w-0">
      <div className="ifp-no-print print:hidden">
        <Link to="/students" className="mb-5 inline-flex items-center gap-2 text-xs font-semibold text-slate-500 transition hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300">
          <ArrowLeft size={15}/> Back to students
        </Link>

        <div className="mb-6 flex flex-col gap-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(16,36,59,.035)] dark:border-slate-800 dark:bg-[#101e2e] lg:flex-row lg:items-center lg:justify-between sm:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <div aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-[#e6f4f3] text-lg font-bold text-[#147d78] dark:bg-[#163b42] dark:text-[#8be0d7]">{initials || "—"}</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">{fullName}</h1>
                <StatusBadge status={student.status}/>
              </div>
              <p className="mt-1 text-xs font-semibold text-blue-700 dark:text-blue-300">{student.student_code}</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5"><CalendarDays size={13}/> Enrolled {formatDate(student.enrolled_at)}</span>
                <span className="inline-flex items-center gap-1.5"><Phone size={13}/>{student.phone || "Phone not recorded"}</span>
                <span className="inline-flex min-w-0 items-center gap-1.5"><Mail size={13}/><span className="truncate">{student.email || "Email not recorded"}</span></span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Printer size={15}/> Print</button>
            <button type="button" onClick={() => { setNotice(null); setEditOpen(true); }} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><Pencil size={14}/> Edit student</button>
            <button type="button" onClick={() => setPaymentOpen(true)} disabled={!financials} title={!financials ? "Assign a program with a fee schedule before recording payment." : undefined} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"><CircleDollarSign size={15}/> Record payment</button>
          </div>
        </div>

        {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">{notice}</p>}

        <div role="tablist" aria-label="Student information" className="mb-5 flex min-w-0 gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" role="tab" id={`student-tab-${tab.id}`} aria-selected={activeTab === tab.id} aria-controls={`student-panel-${tab.id}`} onClick={() => setActiveTab(tab.id)} className={`shrink-0 border-b-2 px-3 py-3 text-xs font-semibold transition sm:px-4 ${activeTab === tab.id ? "border-[#1dafa9] text-[#137f7a] dark:text-[#8be0d7]" : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"}`}>{tab.label}</button>
          ))}
        </div>

        <section id={`student-panel-${activeTab}`} role="tabpanel" aria-labelledby={`student-tab-${activeTab}`} className="min-w-0">
          {activeTab === "overview" && (
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel className="min-w-0">
                <CardHeading icon={<UserRound size={17}/>} title="Personal information" action={<button type="button" onClick={() => setEditOpen(true)} aria-label="Edit personal information" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-300"><Pencil size={15}/></button>}/>
                <div className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Info label="Full name" value={fullName}/>
                  <Info label="Phone number" value={student.phone}/>
                  <Info label="Email address" value={student.email}/>
                  <Info label="Age" value={student.age ? `${student.age} years` : null}/>
                  <Info label="Gender" value={student.gender ? genderNames[student.gender] : null}/>
                  <Info label="Address" value={student.address} icon={<MapPin size={13}/>}/>
                </div>
              </Panel>

              <Panel className="min-w-0">
                <CardHeading icon={<UsersRound size={17}/>} title="Enrollment information"/>
                <div className="mt-5 grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  <Info label="Assigned group" value={groupName}/>
                  <Info label="Registration date" value={formatDate(student.enrolled_at)}/>
                  <Info label="Enrollment status" value={statusNames[student.status]}/>
                  <Info label="Program" value={program?.name ?? null}/>
                  <Info label="Program start" value={formatDate(program?.start_date ?? null)}/>
                  <Info label="Program end" value={formatDate(program?.end_date ?? null)}/>
                </div>
              </Panel>

              <FinancialCard summary={financials}/>
              <AttendanceCard summary={attendanceSummary} records={attendance}/>
            </div>
          )}

          {activeTab === "attendance" && (
            <Panel className="min-w-0 p-0">
              <div className="border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
                <CardHeading icon={<Clock3 size={17}/>} title="Attendance history"/>
                <div className="mt-4 grid gap-2 sm:grid-cols-3">
                  <label className="text-[11px] font-medium text-slate-500">From<input type="date" value={attendanceFilters.from} onChange={(event) => setAttendanceFilters((filters) => ({ ...filters, from: event.target.value }))} className={fieldClass}/></label>
                  <label className="text-[11px] font-medium text-slate-500">To<input type="date" value={attendanceFilters.to} onChange={(event) => setAttendanceFilters((filters) => ({ ...filters, to: event.target.value }))} className={fieldClass}/></label>
                  <label className="text-[11px] font-medium text-slate-500">Status<select value={attendanceFilters.status} onChange={(event) => setAttendanceFilters((filters) => ({ ...filters, status: event.target.value as AttendanceFilters["status"] }))} className={fieldClass}><option value="all">All statuses</option>{Object.entries(attendanceNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                </div>
              </div>
              <div className="min-w-0 overflow-x-auto">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <caption className="sr-only">Attendance history for this student</caption>
                  <thead><tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:bg-slate-900/30"><th className="px-4 py-3">Date</th><th className="px-4 py-3">Group / session</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Notes</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAttendance.map((record) => <tr key={record.id}><td className="whitespace-nowrap px-4 py-3">{formatDate(record.class_date)}</td><td className="px-4 py-3">{record.group_name || "Group unavailable"}</td><td className="px-4 py-3"><AttendanceBadge status={record.status}/></td><td className="max-w-72 px-4 py-3 text-slate-500">{record.notes || "—"}</td></tr>)}
                  </tbody>
                </table>
                {filteredAttendance.length === 0 && <div className="p-5"><EmptyState title={attendance.length ? "No attendance matches" : "No attendance records"} description={attendance.length ? "Adjust the date or status filters." : "Attendance records will appear here when recorded for this student."}/></div>}
              </div>
            </Panel>
          )}

          {activeTab === "payments" && (
            <PaymentHistory payments={payments} summary={financials}/>
          )}

          {activeTab === "financial" && (
            <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
              <Panel>
                <CardHeading icon={<CircleDollarSign size={17}/>} title="Financial summary"/>
                {financials ? (
                  <>
                    <div className="mt-5 space-y-3">
                      <FinancialLine label="Total program cost" value={formatHTG(financials.totalCost)}/>
                      <FinancialLine label="Registration fee" value={formatHTG(financials.registrationFee)}/>
                      <FinancialLine label="Training / course fee" value={formatHTG(financials.trainingFee)}/>
                      <div className="border-t border-slate-100 pt-3 dark:border-slate-800"><FinancialLine label="Total paid" value={formatHTG(financials.totalPaid)} positive/></div>
                      <div className="rounded-xl bg-[#eff8f7] p-4 dark:bg-[#132e35]"><FinancialLine label="Outstanding balance" value={formatHTG(financials.balance)} prominent/></div>
                    </div>
                    <p className="mt-4 text-[11px] leading-5 text-slate-500 dark:text-slate-400">Monthly billing is not configured for this program. No monthly charges are included.</p>
                  </>
                ) : <MissingFees/>}
              </Panel>
              <PaymentHistory payments={payments} summary={financials} compact/>
            </div>
          )}
        </section>
      </div>

      <div className="ifp-print-only hidden print:block">
        <div className="mb-6 flex items-center gap-4 border-b border-slate-300 pb-4">
          <img src="/ifp-mark.svg" alt="" className="h-14 w-14"/>
          <div><p className="text-lg font-bold text-[#10243b]">Institut de Formation Professionnelle</p><p className="text-sm text-slate-600">Student profile · {student.student_code}</p></div>
        </div>
        <h1 className="text-2xl font-bold">{fullName}</h1>
        <div className="mt-5 grid grid-cols-2 gap-4">
          <PrintSection title="Personal information">
            <PrintLine label="Phone" value={student.phone}/>
            <PrintLine label="Email" value={student.email}/>
            <PrintLine label="Age" value={student.age ? `${student.age}` : null}/>
            <PrintLine label="Gender" value={student.gender ? genderNames[student.gender] : null}/>
            <PrintLine label="Address" value={student.address}/>
          </PrintSection>
          <PrintSection title="Enrollment">
            <PrintLine label="Student code" value={student.student_code}/>
            <PrintLine label="Group" value={groupName}/>
            <PrintLine label="Program" value={program?.name}/>
            <PrintLine label="Status" value={statusNames[student.status]}/>
            <PrintLine label="Registration date" value={formatDate(student.enrolled_at)}/>
            <PrintLine label="Program period" value={`${formatDate(program?.start_date ?? null)} – ${formatDate(program?.end_date ?? null)}`}/>
          </PrintSection>
          <PrintSection title="Financial summary">
            <PrintLine label="Total program cost" value={financials ? formatHTG(financials.totalCost) : null}/>
            <PrintLine label="Total paid" value={financials ? formatHTG(financials.totalPaid) : null}/>
            <PrintLine label="Outstanding balance" value={financials ? formatHTG(financials.balance) : null}/>
          </PrintSection>
          <PrintSection title="Attendance summary">
            <PrintLine label="Attendance rate" value={`${attendanceSummary.percentage}%`}/>
            <PrintLine label="Present" value={`${attendanceSummary.present}`}/>
            <PrintLine label="Absent" value={`${attendanceSummary.absent}`}/>
            <PrintLine label="Total sessions" value={`${attendanceSummary.total}`}/>
          </PrintSection>
        </div>
      </div>

      {editOpen && <EditStudentModal student={student} groups={groups} programs={programs} canChangeProgram={payments.length === 0} onClose={() => setEditOpen(false)} onSave={handleStudentUpdate}/>}
      {paymentOpen && <RecordPaymentModal initialStudent={student} onClose={() => setPaymentOpen(false)} onRecorded={onPaymentRecorded}/>}
    </div>
  );
}

function PaymentHistory({ payments, summary, compact = false }: { payments: Payment[]; summary: ReturnType<typeof summarizeStudentFinancials>; compact?: boolean }) {
  const totalPaid = payments.reduce((total, payment) => total + Number(payment.amount), 0);
  return (
    <Panel className={`min-w-0 p-0 ${compact ? "" : "overflow-hidden"}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5">
        <CardHeading icon={<ReceiptText size={17}/>} title="Payment history"/>
        <div className="text-right"><p className="text-[10px] text-slate-400">Total paid</p><p className="text-sm font-bold text-slate-900 dark:text-white">{formatHTG(totalPaid)}</p></div>
      </div>
      {summary && <div className="grid grid-cols-2 gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800 sm:px-5"><div><p className="text-[10px] text-slate-400">Total program cost</p><p className="mt-1 text-xs font-semibold">{formatHTG(summary.totalCost)}</p></div><div><p className="text-[10px] text-slate-400">Outstanding</p><p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-300">{formatHTG(summary.balance)}</p></div></div>}
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[850px] text-left text-xs">
          <caption className="sr-only">Payment history and receipt links for this student</caption>
          <thead><tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-semibold uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:bg-slate-900/30"><th className="px-4 py-3">Date / receipt</th><th className="px-4 py-3">Payment type</th><th className="px-4 py-3">Method</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Reference</th><th className="px-4 py-3">Recorded by</th><th className="px-4 py-3">Receipt</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {payments.map((payment) => <tr key={payment.id}><td className="whitespace-nowrap px-4 py-3">{formatDate(payment.paid_at)}<span className="mt-1 block text-[10px] text-slate-400">{payment.receipt_number || "Receipt unavailable"}</span></td><td className="px-4 py-3">{paymentTypeNames[payment.payment_type]}</td><td className="px-4 py-3">{payment.payment_method === "cash" ? "Cash" : payment.payment_method === "other" ? "Other" : "Not recorded"}</td><td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatHTG(payment.amount)}</td><td className="max-w-36 truncate px-4 py-3">{payment.reference || "—"}</td><td className="max-w-44 truncate px-4 py-3">{payment.recorded_by_name || "—"}</td><td className="px-4 py-3"><Link to="/payments/$paymentId/receipt" params={{ paymentId: payment.id }} className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-300"><FileText size={13}/> View</Link></td></tr>)}
          </tbody>
        </table>
        {payments.length === 0 && <div className="p-5"><EmptyState title="No payment records" description="Recorded payments and printable receipts will appear here."/></div>}
      </div>
      {payments.some((payment) => payment.notes) && <div className="border-t border-slate-100 px-4 py-3 text-[11px] text-slate-500 dark:border-slate-800 sm:px-5">{payments.filter((payment) => payment.notes).map((payment) => <p key={payment.id}><span className="font-semibold">{payment.receipt_number || "Payment"} note:</span> {payment.notes}</p>)}</div>}
    </Panel>
  );
}

function FinancialCard({ summary }: { summary: ReturnType<typeof summarizeStudentFinancials> }) {
  return (
    <Panel className="min-w-0">
      <CardHeading icon={<CreditCard size={17}/>} title="Financial summary"/>
      {summary ? (
        <div className="mt-5">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Total program cost" value={formatHTG(summary.totalCost)}/>
            <Metric label="Total paid" value={formatHTG(summary.totalPaid)}/>
          </div>
          <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/70 p-4 dark:border-rose-900/50 dark:bg-rose-950/20">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">Remaining balance</p>
            <p className="mt-1 text-xl font-bold text-rose-700 dark:text-rose-200">{formatHTG(summary.balance)}</p>
          </div>
          <div className="mt-3 grid gap-2 text-[11px] text-slate-500 sm:grid-cols-2 dark:text-slate-400">
            <p>Registration: {formatHTG(summary.registrationPaid)} / {formatHTG(summary.registrationFee)}</p>
            <p>Training: {formatHTG(summary.trainingPaid)} / {formatHTG(summary.trainingFee)}</p>
          </div>
        </div>
      ) : <MissingFees/>}
    </Panel>
  );
}

function AttendanceCard({ summary, records }: { summary: ReturnType<typeof summarizeAttendance>; records: StudentAttendanceRecord[] }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - summary.percentage / 100);
  return (
    <Panel className="min-w-0">
      <CardHeading icon={<CalendarDays size={17}/>} title="Attendance summary"/>
      <div className="mt-5 flex items-center gap-5">
        <div className="relative grid h-24 w-24 shrink-0 place-items-center" role="img" aria-label={`${summary.percentage}% attendance`}>
          <svg viewBox="0 0 84 84" className="-rotate-90" aria-hidden="true">
            <circle cx="42" cy="42" r={radius} fill="none" stroke="currentColor" className="text-slate-100 dark:text-slate-800" strokeWidth="8"/>
            <circle cx="42" cy="42" r={radius} fill="none" stroke="#1dafa9" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={dashOffset}/>
          </svg>
          <span className="absolute text-lg font-bold text-slate-900 dark:text-white">{summary.percentage}%</span>
        </div>
        <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
          <Metric label="Present" value={`${summary.present}`} positive/>
          <Metric label="Absent" value={`${summary.absent}`} negative={summary.absent > 0}/>
          <Metric label="Total sessions" value={`${summary.total}`}/>
          <Metric label="Status" value={records.length ? "Recorded" : "No data"}/>
        </div>
      </div>
      <p className="mt-4 text-[10px] text-slate-400">Attendance rate uses recorded sessions. {summary.total === 0 ? "No attendance records are available." : "Late and excused entries are included in the session count."}</p>
    </Panel>
  );
}

function RecordPaymentModal({ initialStudent, onClose, onRecorded }: { initialStudent: Student; onClose: () => void; onRecorded: (payment: Payment) => void }) {
  const navigate = useNavigate();
  const [students, setStudents] = useState<Student[]>([initialStudent]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [selectedPayments, setSelectedPayments] = useState<Payment[] | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudent.id);
  const [form, setForm] = useState<PaymentFormValues>({
    paymentType: "registration",
    amount: "",
    paidAt: getLocalDateValue(),
    paymentMethod: "cash",
    reference: "",
    notes: "",
  });
  const [idempotencyKey] = useState(() => createIdempotencyKey());
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [paymentLoadError, setPaymentLoadError] = useState<string | null>(null);
  const [paymentDataLoading, setPaymentDataLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const savingRef = useRef(false);
  const selectedStudent = students.find((item) => item.id === selectedStudentId) ?? null;
  const summary = selectedPayments
    ? summarizeStudentFinancials(selectedStudent, selectedPayments)
    : null;
  const balanceAfter = calculateBalanceAfterPayment(summary, form.amount);

  useEffect(() => {
    let active = true;
    Promise.all([getStudents(), getPrograms()])
      .then(([nextStudents, nextPrograms]) => {
        if (!active) return;
        setStudents(nextStudents);
        setPrograms(nextPrograms);
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : "Unable to load payment choices.");
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedStudentId) {
      setSelectedPayments(null);
      setPaymentDataLoading(false);
      return;
    }
    let active = true;
    setSelectedPayments(null);
    setPaymentLoadError(null);
    setPaymentDataLoading(true);
    getStudentPayments(selectedStudentId)
      .then((nextPayments) => {
        if (active) setSelectedPayments(nextPayments);
      })
      .catch((cause: unknown) => {
        if (active) setPaymentLoadError(cause instanceof Error ? cause.message : "Unable to load payment records.");
      })
      .finally(() => {
        if (active) setPaymentDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedStudentId]);

  function updateForm<K extends keyof PaymentFormValues>(key: K, value: PaymentFormValues[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setErrorMessage(null);
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    if (!selectedPayments || paymentDataLoading || paymentLoadError) return;
    const nextErrors = validatePaymentForm(form, selectedStudent, selectedPayments);
    if (!selectedStudent) nextErrors.amount = "Select a student.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    savingRef.current = true;
    setSaving(true);
    setErrorMessage(null);
    const input: PaymentInsert = {
      student_id: selectedStudent!.id,
      payment_type: form.paymentType,
      amount: Number(form.amount),
      paid_at: form.paidAt,
      payment_method: form.paymentMethod,
      reference: form.reference.trim() || null,
      notes: form.notes.trim() || null,
      idempotency_key: idempotencyKey,
    };
    try {
      const payment = await createPayment(input);
      onRecorded(payment);
      await navigate({ to: "/payments/$paymentId/receipt", params: { paymentId: payment.id } });
    } catch (cause: unknown) {
      setErrorMessage(cause instanceof Error ? cause.message : "Unable to record this payment. Your entries are preserved.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  useEffect(() => {
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = priorOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, saving]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 print:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <form role="dialog" aria-modal="true" aria-labelledby="record-payment-title" noValidate onSubmit={submitPayment} className="flex max-h-[95dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#101e2e]">
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div><h2 id="record-payment-title" className="text-lg font-bold text-slate-900 dark:text-white">Record Student Payment</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">All transactions are recorded in Haitian Gourde (HTG).</p></div>
          <button type="button" aria-label="Close payment form" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:hover:bg-slate-800"><X size={16}/></button>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {loadError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load real students or programs: {loadError}</p>}
          {paymentLoadError && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load this student’s payments: {paymentLoadError}</p>}
          {errorMessage && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{errorMessage}</p>}
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Student<select value={selectedStudentId} onChange={(event) => { setSelectedStudentId(event.target.value); setSelectedPayments(null); setPaymentDataLoading(true); setPaymentLoadError(null); setErrors({}); setErrorMessage(null); }} disabled={saving || Boolean(loadError)} className={fieldClass}><option value="">Select a student</option>{students.map((item) => <option key={item.id} value={item.id}>{item.first_name} {item.last_name} · {item.student_code}</option>)}</select></label>
          <div className="rounded-xl border border-[#d6eeeb] bg-[#f1faf9] p-4 dark:border-[#234c4e] dark:bg-[#122d33]">
            <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-wide text-[#137f7a] dark:text-[#8be0d7]">Current balance</p><p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{paymentDataLoading ? "Loading…" : summary ? formatHTG(summary.balance) : "Fee schedule unavailable"}</p><p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{selectedStudent ? `${selectedStudent.first_name} ${selectedStudent.last_name}` : "Choose a student"} · Program cost {summary ? formatHTG(summary.totalCost) : "—"}</p></div><CircleDollarSign size={22} className="text-[#159b95]"/></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput label="Payment type" error={errors.paymentType}><select value={form.paymentType} onChange={(event) => updateForm("paymentType", event.target.value as PaymentFormValues["paymentType"])} className={fieldClass} disabled={saving}><option value="registration">Registration fee</option><option value="training">Training / course fee</option></select></FormInput>
            <FormInput label="Amount (HTG)" required error={errors.amount}><input type="number" min="1" step="1" inputMode="numeric" value={form.amount} onChange={(event) => updateForm("amount", event.target.value)} placeholder="Enter amount" className={fieldClass} disabled={saving} aria-invalid={Boolean(errors.amount)}/></FormInput>
            <FormInput label="Payment date" required error={errors.paidAt}><input type="date" value={form.paidAt} onChange={(event) => updateForm("paidAt", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Payment method" required error={errors.paymentMethod}><select value={form.paymentMethod} onChange={(event) => updateForm("paymentMethod", event.target.value as PaymentFormValues["paymentMethod"])} className={fieldClass} disabled={saving}><option value="cash">Cash</option><option value="other">Other</option></select></FormInput>
            <FormInput label="Reference number"><input value={form.reference} onChange={(event) => updateForm("reference", event.target.value)} placeholder="Optional reference" className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Notes"><input value={form.notes} onChange={(event) => updateForm("notes", event.target.value)} placeholder="Optional notes" className={fieldClass} disabled={saving}/></FormInput>
          </div>
          <div className={`flex items-center justify-between rounded-lg border px-4 py-3 ${balanceAfter !== null && balanceAfter < 0 ? "border-rose-200 bg-rose-50 dark:border-rose-900 dark:bg-rose-950/20" : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50"}`}>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Balance after this payment</span>
            <span className={`text-sm font-bold ${balanceAfter !== null && balanceAfter < 0 ? "text-rose-700 dark:text-rose-300" : "text-slate-900 dark:text-white"}`}>{balanceAfter === null ? "—" : formatHTG(balanceAfter)}</span>
          </div>
          <p className="text-[10px] leading-5 text-slate-500 dark:text-slate-400">Monthly billing is not configured for this program. Payments are limited to the remaining amount of the selected fee category.</p>
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#101e2e] sm:flex-row sm:justify-end sm:px-6">
          <button type="button" onClick={onClose} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button>
          <button type="submit" disabled={saving || Boolean(loadError) || Boolean(paymentLoadError) || paymentDataLoading || !selectedStudent || !summary} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">
            {saving ? <><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true"/> Recording…</> : <><ReceiptText size={15}/> Record &amp; view receipt</>}
          </button>
        </div>
      </form>
    </div>
  );
}

type EditForm = {
  fullName: string;
  phone: string;
  email: string;
  age: string;
  gender: StudentGender | "";
  address: string;
  enrolledAt: string;
  groupId: string;
  programId: string;
  status: StudentStatus;
};

function EditStudentModal({ student, groups, programs, canChangeProgram, onClose, onSave }: {
  student: Student;
  groups: TrainingGroup[];
  programs: Program[];
  canChangeProgram: boolean;
  onClose: () => void;
  onSave: (input: StudentUpdate) => Promise<void>;
}) {
  const [form, setForm] = useState<EditForm>({
    fullName: `${student.first_name} ${student.last_name}`,
    phone: student.phone ?? "",
    email: student.email ?? "",
    age: student.age ? String(student.age) : "",
    gender: student.gender ?? "",
    address: student.address ?? "",
    enrolledAt: student.enrolled_at,
    groupId: student.group_id ?? "",
    programId: student.program_id ?? "",
    status: student.status,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function setField<K extends keyof EditForm>(key: K, value: EditForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    const nameParts = form.fullName.trim().split(/\s+/).filter(Boolean);
    const age = Number(form.age);
    if (nameParts.length < 2) nextErrors.fullName = "Enter the student's first and last name.";
    if (!form.phone.trim()) nextErrors.phone = "Enter a phone number.";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = "Enter a valid email address.";
    if (form.age.trim() && (!Number.isInteger(age) || age < 1 || age > 120)) nextErrors.age = "Enter an age between 1 and 120.";
    if (!isValidDateValue(form.enrolledAt)) nextErrors.enrolledAt = "Choose a valid enrollment date.";
    if (form.programId && !programs.some((program) => program.id === form.programId)) nextErrors.programId = "Choose a valid program.";
    if (form.groupId && !groups.some((group) => group.id === form.groupId)) nextErrors.groupId = "Choose a valid training group.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const namePartsForSave = form.fullName.trim().split(/\s+/).filter(Boolean);
    const lastName = namePartsForSave.pop() ?? "";
    const input: StudentUpdate = {
      first_name: namePartsForSave.join(" "),
      last_name: lastName,
      email: form.email.trim() || null,
      phone: form.phone.trim(),
      age: form.age.trim() ? Number(form.age) : null,
      gender: form.gender || null,
      address: form.address.trim() || null,
      group_id: form.groupId || null,
      program_id: form.programId || null,
      status: form.status,
      enrolled_at: form.enrolledAt,
    };
    setSaving(true);
    setErrorMessage(null);
    try {
      await onSave(input);
    } catch (cause: unknown) {
      setErrorMessage(cause instanceof Error ? cause.message : "Unable to update this student. Your changes are preserved.");
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = priorOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, saving]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-5 print:hidden" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <form role="dialog" aria-modal="true" aria-labelledby="edit-student-title" noValidate onSubmit={submit} className="flex max-h-[95dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-[#101e2e]">
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800"><div><h2 id="edit-student-title" className="text-lg font-bold text-slate-900 dark:text-white">Edit student</h2><p className="mt-1 text-xs text-slate-500">Update the existing student record.</p></div><button type="button" aria-label="Close edit form" onClick={onClose} disabled={saving} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"><X size={16}/></button></div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {errorMessage && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">{errorMessage}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormInput label="Full name" required error={errors.fullName}><input autoComplete="name" value={form.fullName} onChange={(event) => setField("fullName", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Phone number" required error={errors.phone}><input type="tel" autoComplete="tel" value={form.phone} onChange={(event) => setField("phone", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Email address" error={errors.email}><input type="email" autoComplete="email" value={form.email} onChange={(event) => setField("email", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Age" error={errors.age}><input type="number" min="1" max="120" step="1" value={form.age} onChange={(event) => setField("age", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Gender"><select value={form.gender} onChange={(event) => setField("gender", event.target.value as StudentGender | "")} className={fieldClass} disabled={saving}><option value="">Not specified</option>{Object.entries(genderNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormInput>
            <FormInput label="Address"><input autoComplete="street-address" value={form.address} onChange={(event) => setField("address", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Registration date" required error={errors.enrolledAt}><input type="date" value={form.enrolledAt} onChange={(event) => setField("enrolledAt", event.target.value)} className={fieldClass} disabled={saving}/></FormInput>
            <FormInput label="Assigned group" error={errors.groupId}><select value={form.groupId} onChange={(event) => setField("groupId", event.target.value)} className={fieldClass} disabled={saving}><option value="">Unassigned</option>{groups.map((group) => <option key={group.id} value={group.id}>{group.name}{!group.is_active ? " (inactive)" : ""}</option>)}</select><p className="mt-1 text-[10px] text-slate-400">The database checks group availability and capacity when saved.</p></FormInput>
            <FormInput label="Assigned program" error={errors.programId}><select value={form.programId} onChange={(event) => setField("programId", event.target.value)} className={fieldClass} disabled={saving || !canChangeProgram}><option value="">No program assigned</option>{programs.map((program) => <option key={program.id} value={program.id}>{program.name}{!program.is_active ? " (inactive)" : ""}</option>)}</select>{!canChangeProgram && <p className="mt-1 text-[10px] text-slate-400">Program and fee snapshot are locked after the first payment.</p>}</FormInput>
            <FormInput label="Enrollment status"><select value={form.status} onChange={(event) => setField("status", event.target.value as StudentStatus)} className={fieldClass} disabled={saving}>{Object.entries(statusNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></FormInput>
          </div>
        </div>
        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-100 px-5 py-4 dark:border-slate-800 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} disabled={saving} className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Cancel</button><button type="submit" disabled={saving} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{saving ? "Saving…" : <><Check size={15}/> Save changes</>}</button></div>
      </form>
    </div>
  );
}

function CardHeading({ icon, title, action }: { icon: ReactNode; title: string; action?: ReactNode }) {
  return <div className="flex items-center gap-2.5"><span className="text-[#159b95]">{icon}</span><h2 className="min-w-0 flex-1 text-sm font-bold text-slate-900 dark:text-white">{title}</h2>{action}</div>;
}

function Info({ label, value, icon }: { label: string; value: string | number | null | undefined; icon?: ReactNode }) {
  return <div className="min-w-0"><p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 flex min-w-0 items-center gap-1.5 break-words text-xs font-semibold text-slate-700 dark:text-slate-200">{icon}<span>{value || "—"}</span></p></div>;
}

function Metric({ label, value, positive = false, negative = false }: { label: string; value: string; positive?: boolean; negative?: boolean }) {
  return <div className="min-w-0 rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/50"><p className="truncate text-[10px] text-slate-400">{label}</p><p className={`mt-1 truncate text-sm font-bold ${positive ? "text-emerald-700 dark:text-emerald-300" : negative ? "text-rose-600 dark:text-rose-300" : "text-slate-800 dark:text-slate-100"}`}>{value}</p></div>;
}

function FinancialLine({ label, value, positive = false, prominent = false }: { label: string; value: string; positive?: boolean; prominent?: boolean }) {
  return <div className="flex items-center justify-between gap-4"><span className={`text-xs ${prominent ? "font-bold text-slate-800 dark:text-white" : "text-slate-500 dark:text-slate-400"}`}>{label}</span><span className={`${prominent ? "text-lg font-bold text-rose-700 dark:text-rose-300" : "text-xs font-semibold"} ${positive ? "text-emerald-700 dark:text-emerald-300" : ""}`}>{value}</span></div>;
}

function StatusBadge({ status }: { status: StudentStatus }) {
  const style = status === "active" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : status === "inactive" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${style}`}>{statusNames[status]}</span>;
}

function AttendanceBadge({ status }: { status: AttendanceStatus }) {
  const style = status === "present" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" : status === "absent" ? "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300" : status === "late" ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${style}`}>{attendanceNames[status]}</span>;
}

function FormInput({ label, required = false, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return <label className="block min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300">{label}{required && <span className="ml-1 text-rose-600" aria-hidden="true">*</span>}{children}{error && <span role="alert" className="mt-1 block text-[10px] text-rose-700 dark:text-rose-300">{error}</span>}</label>;
}

function MissingFees() {
  return <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/20 dark:text-amber-200">No program fee schedule is assigned. Assign a program before using financial actions.</div>;
}

function PrintSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="break-inside-avoid rounded-lg border border-slate-300 p-4"><h2 className="mb-3 text-sm font-bold">{title}</h2>{children}</section>;
}

function PrintLine({ label, value }: { label: string; value: string | null | undefined }) {
  return <p className="mb-1.5 flex justify-between gap-3 text-xs"><span className="text-slate-500">{label}</span><span className="text-right font-medium">{value || "—"}</span></p>;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not recorded";
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date) : "Not recorded";
}

function isValidDateValue(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match.map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  throw new Error("Secure random identifiers are not available in this browser.");
}
