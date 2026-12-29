import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { ArrowLeft, Printer, ReceiptText } from "lucide-react";
import { useEffect, useState } from "react";
import { Brand } from "@/components/brand";
import { EmptyState, Panel } from "@/components/ui";
import {
  getGroups,
  getPaymentById,
  getPrograms,
  getStudentById,
  getStudentPayments,
} from "@/lib/data";
import { formatHTG } from "@/lib/format";
import { summarizeStudentFinancials } from "@/lib/student-details";
import type { Payment, Program, Student, TrainingGroup } from "@/lib/types";

export const Route = createFileRoute("/payments/$paymentId/receipt")({ component: PaymentReceiptPage });

function PaymentReceiptPage() {
  const { paymentId } = useParams({ from: "/payments/$paymentId/receipt" });
  const [payment, setPayment] = useState<Payment | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [group, setGroup] = useState<TrainingGroup | null>(null);
  const [program, setProgram] = useState<Program | null>(null);
  const [remainingBalance, setRemainingBalance] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getPaymentById(paymentId), getGroups(), getPrograms()])
      .then(async ([nextPayment, groups, programs]) => {
        if (!active) return;
        if (!nextPayment) {
          setPayment(null);
          setStudent(null);
          setGroup(null);
          setProgram(null);
          setRemainingBalance(null);
          return;
        }
        const [nextStudent, payments] = await Promise.all([
          getStudentById(nextPayment.student_id),
          getStudentPayments(nextPayment.student_id),
        ]);
        if (!active) return;
        const nextProgram = programs.find((item) => item.id === nextStudent?.program_id) ?? null;
        setPayment(nextPayment);
        setStudent(nextStudent);
        setGroup(groups.find((item) => item.id === nextStudent?.group_id) ?? null);
        setProgram(nextProgram);
        setRemainingBalance(summarizeStudentFinancials(nextStudent, payments)?.balance ?? null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : "Unable to load this receipt.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [paymentId]);

  if (loading) return <div className="py-12"><EmptyState title="Loading receipt" description="Fetching the recorded payment details."/></div>;
  if (error) return <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">Could not load receipt data: {error}</div>;
  if (!payment || !student) return <Panel><EmptyState title="Receipt not found" description="This payment receipt is unavailable or you do not have permission to view it."/></Panel>;

  const fullName = `${student.first_name} ${student.last_name}`;
  const receiptDate = formatDate(payment.paid_at);
  return (
    <div className="mx-auto max-w-3xl">
      <div className="ifp-no-print print:hidden mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to="/students/$studentId" params={{ studentId: student.id }} className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-blue-700 dark:text-slate-400 dark:hover:text-blue-300"><ArrowLeft size={15}/> Back to student</Link>
        <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#2563eb] px-4 text-xs font-semibold text-white hover:bg-blue-700"><Printer size={15}/> Print receipt</button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-[#101e2e] sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-col gap-5 border-b border-dashed border-slate-300 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3"><Brand/><div className="hidden border-l border-slate-200 pl-3 sm:block dark:border-slate-700"><p className="text-[10px] uppercase tracking-wide text-slate-400">Official payment receipt</p><p className="mt-1 text-xs font-semibold text-slate-700 dark:text-slate-200">Haitian Gourde (HTG)</p></div></div>
          <div className="sm:text-right"><p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Receipt number</p><p className="mt-1 font-mono text-sm font-bold text-slate-900 dark:text-white">{payment.receipt_number || "Unavailable"}</p><p className="mt-1 text-xs text-slate-500">{receiptDate}</p></div>
        </div>

        <div className="py-6">
          <div className="mb-6 flex items-start gap-3"><span className="rounded-xl bg-[#e6f4f3] p-3 text-[#147d78] dark:bg-[#163b42] dark:text-[#8be0d7]"><ReceiptText size={20}/></span><div><h1 className="text-xl font-bold text-slate-900 dark:text-white">Payment received</h1><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The transaction below was recorded in the IFP administration system.</p></div></div>
          <div className="rounded-xl bg-[#f4f8fa] p-4 dark:bg-[#0b1522] sm:p-5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Amount received</p>
            <p className="mt-1 text-3xl font-bold tracking-tight text-[#10243b] dark:text-white">{formatHTG(payment.amount)}</p>
          </div>
          <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            <ReceiptInfo label="Student" value={fullName}/>
            <ReceiptInfo label="Student code" value={student.student_code}/>
            <ReceiptInfo label="Group" value={group?.name ?? "Not assigned"}/>
            <ReceiptInfo label="Program" value={program?.name ?? "Not assigned"}/>
            <ReceiptInfo label="Payment type" value={payment.payment_type === "registration" ? "Registration fee" : "Training / course fee"}/>
            <ReceiptInfo label="Payment date" value={receiptDate}/>
            <ReceiptInfo label="Payment method" value={payment.payment_method === "cash" ? "Cash" : payment.payment_method === "other" ? "Other" : "Not recorded"}/>
            <ReceiptInfo label="Reference number" value={payment.reference || "Not provided"}/>
            <ReceiptInfo label="Balance remaining" value={remainingBalance === null ? "Unavailable" : formatHTG(remainingBalance)} emphasize/>
            <ReceiptInfo label="Recorded by" value={payment.recorded_by_name || "Not recorded"}/>
          </div>
          {payment.notes && <div className="mt-6 border-t border-slate-100 pt-4 dark:border-slate-800"><ReceiptInfo label="Notes" value={payment.notes}/></div>}
        </div>

        <div className="border-t border-dashed border-slate-300 pt-5 text-center">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Institut de Formation Professionnelle</p>
          <p className="mt-1 text-[10px] text-slate-400">Keep this receipt for your records.</p>
        </div>
      </div>
    </div>
  );
}

function ReceiptInfo({ label, value, emphasize = false }: { label: string; value: string; emphasize?: boolean }) {
  return <div className="min-w-0"><p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</p><p className={`mt-1 break-words text-xs ${emphasize ? "font-bold text-rose-700 dark:text-rose-300" : "font-semibold text-slate-800 dark:text-slate-100"}`}>{value}</p></div>;
}

function formatDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date) : value;
}
