import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Search, Plus, Download, X, UserPlus } from "lucide-react";
import { PageHeading, Panel, StatusPill, EmptyState } from "@/components/ui";
import { demoStudents } from "@/lib/demo-data";
import { getStudents, getGroups, createStudent } from "@/lib/data";
import type { Student, TrainingGroup } from "@/lib/types";
export const Route = createFileRoute("/students")({ component: StudentsPage });

function StudentsPage() {
  const [students, setStudents] = useState<Student[]>(demoStudents);
  const [groups, setGroups] = useState<TrainingGroup[]>([]);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ first_name: "", last_name: "", email: "", phone: "", group_id: "" });

  useEffect(() => {
    getStudents().then(setStudents).catch(e => setNotice(e.message));
    getGroups().then(data => { setGroups(data); setForm(current => ({ ...current, group_id: data[0]?.id ?? "" })); }).catch(e => setNotice(e.message));
  }, []);
  const filtered = useMemo(() => students.filter(s => `${s.first_name} ${s.last_name} ${s.student_code}`.toLowerCase().includes(query.toLowerCase())), [students, query]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setNotice("");
    try {
      const created = await createStudent({ ...form, email: form.email || null, phone: form.phone || null, status: "active", enrolled_at: new Date().toISOString().slice(0,10) });
      setStudents(current => [created, ...current]); setShowForm(false); setForm({ first_name:"",last_name:"",email:"",phone:"",group_id:groups[0]?.id ?? "" }); setNotice("Étudiant ajouté avec succès.");
    } catch (err) { setNotice(err instanceof Error ? err.message : "Impossible d'enregistrer l'étudiant."); }
    finally { setBusy(false); }
  }

  return <div><PageHeading title="Étudiants" description="Gérez les inscriptions et les dossiers des étudiants." action={<button onClick={()=>setShowForm(true)} className="inline-flex items-center gap-2 rounded-xl bg-[#10243b] px-4 py-2.5 text-xs font-semibold text-white"><Plus size={15}/> Nouvel étudiant</button>}/>
    {notice && <p className="mb-4 rounded-lg bg-teal-50 p-3 text-xs text-teal-800">{notice}</p>}
    <Panel><div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="text-sm font-bold">Liste des étudiants</h3><p className="mt-1 text-[11px] text-slate-400">{students.length} dossier(s)</p></div><div className="flex gap-2"><label className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 px-3"><Search size={15} className="text-slate-400"/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Rechercher…" className="w-40 text-xs outline-none"/></label><button className="rounded-lg border border-slate-200 px-3 text-slate-500"><Download size={15}/></button></div></div>
      <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left"><thead><tr className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400"><th className="pb-3">Étudiant</th><th className="pb-3">Code IFP</th><th className="pb-3">Groupe</th><th className="pb-3">Inscription</th><th className="pb-3">Statut</th></tr></thead><tbody>{filtered.map(s=><tr key={s.id} className="border-b border-slate-50 last:border-0"><td className="py-3"><p className="text-xs font-semibold">{s.first_name} {s.last_name}</p><p className="text-[10px] text-slate-400">{s.email ?? s.phone ?? "—"}</p></td><td className="py-3 text-xs text-slate-500">{s.student_code}</td><td className="py-3 text-xs text-slate-500">{groups.find(g => g.id === s.group_id)?.name ?? (s.group_id === "group-sat" ? "Groupe du samedi" : s.group_id === "group-sun" ? "Groupe du dimanche" : "Non assigné")}</td><td className="py-3 text-xs text-slate-500">{new Date(s.enrolled_at).toLocaleDateString("fr-FR")}</td><td className="py-3"><StatusPill status={s.status}/></td></tr>)}</tbody></table>{filtered.length===0 && <EmptyState title="Aucun étudiant trouvé" description="Essayez une autre recherche ou ajoutez un étudiant."/ >}</div>
    </Panel>
    {showForm && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><form onSubmit={submit} className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"><div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-bold">Nouvelle inscription</h2><p className="text-xs text-slate-400">Créer un dossier étudiant</p></div><button type="button" onClick={()=>setShowForm(false)}><X size={19}/></button></div><div className="grid gap-4 sm:grid-cols-2">{[["first_name","Prénom"],["last_name","Nom"],["email","E-mail"],["phone","Téléphone"]].map(([key,label])=><label key={key} className="text-xs font-semibold text-slate-600">{label}<input required={key==="first_name"||key==="last_name"} type={key==="email"?"email":"text"} value={form[key as keyof typeof form]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal outline-none focus:border-[#1dafa9]"/></label>)}
      <label className="text-xs font-semibold text-slate-600 sm:col-span-2">Groupe<select value={form.group_id} onChange={e=>setForm(f=>({...f,group_id:e.target.value}))} className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 font-normal">{groups.map(group => <option key={group.id} value={group.id}>{group.name}</option>)}</select></label></div><button disabled={busy} className="mt-6 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#10243b] text-xs font-semibold text-white disabled:opacity-60"><UserPlus size={15}/>{busy?"Enregistrement…":"Enregistrer l'étudiant"}</button></form></div>}
  </div>;
}