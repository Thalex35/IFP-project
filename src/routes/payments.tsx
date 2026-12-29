import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CircleDollarSign, FileText } from "lucide-react";
import { EmptyState, PageHeading, Panel } from "@/components/ui";
import { formatHTG } from "@/lib/format";
import { getPayments, getPrograms, getStudents } from "@/lib/data";
import type { Payment, Program, Student } from "@/lib/types";

export const Route = createFileRoute("/payments")({ component: PaymentsRoute });

function PaymentsRoute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return pathname === "/payments" ? <PaymentsOverview/> : <Outlet/>;
}

function PaymentsOverview() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([getPayments(), getStudents(), getPrograms()])
      .then(([nextPayments, nextStudents, nextPrograms]) => {
        if (!active) return;
        setPayments(nextPayments);
        setStudents(nextStudents);
        setPrograms(nextPrograms);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load payment records.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const studentNames = useMemo(
    () => new Map(students.map((student) => [student.id, `${student.first_name} ${student.last_name}`])),
    [students],
  );
  const totalReceived = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const activePrograms = programs.filter((program) => program.is_active);

  return <div className="min-w-0">
    <PageHeading title="Paiements" description="Consultez les transactions enregistrées et les frais des formations."/>
    {error && <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load payment records: {error}</p>}
    <div className="mb-5 grid gap-4 sm:grid-cols-2">
      <Panel><p className="text-xs text-slate-500 dark:text-slate-400">Recorded transactions</p><p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{loading || error ? "—" : payments.length}</p></Panel>
      <Panel><p className="text-xs text-slate-500 dark:text-slate-400">Total received</p><p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{loading || error ? "—" : formatHTG(totalReceived)}</p></Panel>
    </div>
    <div className="grid gap-4 xl:grid-cols-[.8fr_1.2fr]">
      <Panel className="min-w-0">
        <div className="mb-4 flex items-center gap-2"><CircleDollarSign size={17} className="text-[#148c86]"/><h2 className="text-sm font-bold">Active program fees</h2></div>
        {loading ? <EmptyState title="Loading fee schedules" description="Fetching active program fees."/>
          : error ? <EmptyState title="Data unavailable" description="See the error message above."/>
          : activePrograms.length === 0 ? <EmptyState title="No active fee schedule" description="Active programs with configured fees will appear here."/>
          : <div className="space-y-3">{activePrograms.map((program) => <div key={program.id} className="rounded-xl border border-slate-100 p-4 dark:border-slate-800"><p className="text-xs font-semibold text-slate-900 dark:text-white">{program.name}</p><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-slate-500 dark:text-slate-400"><span>Registration: {formatAmount(program.registration_fee)}</span><span>Training: {formatAmount(program.training_fee)}</span></div></div>)}</div>}
      </Panel>
      <Panel className="min-w-0 p-0">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 p-4 dark:border-slate-800 sm:p-5"><div><h2 className="text-sm font-bold">Recorded payments</h2><p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Payment history from Supabase</p></div><Link to="/students" className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline dark:text-blue-300">Students <ArrowUpRight size={13}/></Link></div>
        {loading ? <div className="p-6"><EmptyState title="Loading payments" description="Fetching recorded transactions."/></div>
          : error ? <div className="p-6"><EmptyState title="Data unavailable" description="See the error message above."/></div>
          : payments.length === 0 ? <div className="p-6"><EmptyState title="No payments recorded" description="Recorded student payments will appear here."/></div>
          : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-xs"><thead><tr className="border-b border-slate-100 bg-slate-50/70 text-[10px] uppercase tracking-wide text-slate-400 dark:border-slate-800 dark:bg-slate-900/30"><th className="px-4 py-3">Student</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Method</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Receipt</th></tr></thead><tbody className="divide-y divide-slate-100 dark:divide-slate-800">{payments.map((payment) => <tr key={payment.id}><td className="px-4 py-3 font-semibold">{studentNames.get(payment.student_id) ?? "Student unavailable"}</td><td className="px-4 py-3">{payment.payment_type === "registration" ? "Registration fee" : "Training fee"}</td><td className="whitespace-nowrap px-4 py-3">{formatDate(payment.paid_at)}</td><td className="px-4 py-3">{payment.payment_method === "cash" ? "Cash" : payment.payment_method === "other" ? "Other" : "Not recorded"}</td><td className="whitespace-nowrap px-4 py-3 text-right font-semibold">{formatHTG(payment.amount)}</td><td className="px-4 py-3">{payment.receipt_number ? <Link to="/payments/$paymentId/receipt" params={{ paymentId: payment.id }} className="inline-flex items-center gap-1 text-blue-700 hover:underline dark:text-blue-300"><FileText size={13}/> View</Link> : "—"}</td></tr>)}</tbody></table></div>}
      </Panel>
    </div>
  </div>;
}

function formatAmount(value: number | null): string {
  return value === null ? "Not configured" : formatHTG(value);
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" })
    .format(new Date(year, month - 1, day));
}
