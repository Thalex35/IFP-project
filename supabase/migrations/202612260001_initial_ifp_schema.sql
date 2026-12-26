-- IFP initial schema. Review and apply to the dedicated IFP Supabase project only.
-- Staff authorization is read from app_metadata.role (never user_metadata).
-- Supported values: "admin" and "secretary".

create extension if not exists pgcrypto;

create or replace function public.current_staff_role()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), '');
$$;

create table if not exists public.training_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  training_day text not null check (training_day in ('saturday', 'sunday')),
  capacity integer not null default 16 check (capacity > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_code text unique,
  first_name text not null,
  last_name text not null,
  email text,
  phone text,
  group_id uuid references public.training_groups(id) on delete set null,
  status text not null default 'active' check (status in ('active', 'inactive', 'completed')),
  enrolled_at date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  duration_months integer not null default 4 check (duration_months > 0),
  start_date date,
  end_date date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.program_modules (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  title text not null,
  description text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique(program_id, position)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.program_modules(id) on delete cascade,
  title text not null,
  description text,
  position integer not null default 0,
  estimated_minutes integer,
  created_at timestamptz not null default now()
);

create table if not exists public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.training_groups(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  session_date date not null,
  starts_at time,
  ends_at time,
  notes text,
  created_at timestamptz not null default now(),
  unique(group_id, session_date, starts_at)
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  group_id uuid not null references public.training_groups(id) on delete cascade,
  class_date date not null,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(student_id, class_date)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  payment_type text not null check (payment_type in ('registration', 'training')),
  amount integer not null check (amount > 0),
  currency text not null default 'HTG' check (currency = 'HTG'),
  paid_at date not null default current_date,
  reference text,
  notes text,
  recorded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  description text,
  created_at timestamptz not null default now()
);

create index if not exists students_group_id_idx on public.students(group_id);
create index if not exists students_status_idx on public.students(status);
create index if not exists attendance_student_date_idx on public.attendance(student_id, class_date desc);
create index if not exists payments_student_date_idx on public.payments(student_id, paid_at desc);
create index if not exists class_sessions_group_date_idx on public.class_sessions(group_id, session_date);

-- Generate human-readable student codes on insert.
create sequence if not exists public.student_code_seq start 1;
create or replace function public.assign_student_code()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.student_code is null or length(trim(new.student_code)) = 0 then
    new.student_code := 'IFP-' || to_char(coalesce(new.enrolled_at, current_date), 'YYYY') || '-' ||
      lpad(nextval('public.student_code_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists students_assign_code on public.students;
create trigger students_assign_code
before insert on public.students
for each row execute function public.assign_student_code();

-- RLS on every public table.
alter table public.training_groups enable row level security;
alter table public.students enable row level security;
alter table public.programs enable row level security;
alter table public.program_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.class_sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.payments enable row level security;
alter table public.activity_logs enable row level security;

revoke all on public.training_groups, public.students, public.programs, public.program_modules,
  public.lessons, public.class_sessions, public.attendance, public.payments, public.activity_logs from anon;

grant select, insert, update, delete on public.training_groups, public.students,
  public.programs, public.program_modules, public.lessons, public.class_sessions,
  public.attendance, public.payments, public.activity_logs to authenticated;
grant usage, select on sequence public.student_code_seq to authenticated;

-- Admin and secretary can operate daily records.
create policy "staff read groups" on public.training_groups for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin manage groups" on public.training_groups for all to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

create policy "staff read students" on public.students for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff insert students" on public.students for insert to authenticated
with check (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff update students" on public.students for update to authenticated
using (public.current_staff_role() in ('admin', 'secretary'))
with check (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin delete students" on public.students for delete to authenticated
using (public.current_staff_role() = 'admin');

create policy "staff read programs" on public.programs for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin manage programs" on public.programs for all to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

create policy "staff read modules" on public.program_modules for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin manage modules" on public.program_modules for all to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

create policy "staff read lessons" on public.lessons for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin manage lessons" on public.lessons for all to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

create policy "staff read sessions" on public.class_sessions for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin manage sessions" on public.class_sessions for all to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

create policy "staff read attendance" on public.attendance for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff insert attendance" on public.attendance for insert to authenticated
with check (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff update attendance" on public.attendance for update to authenticated
using (public.current_staff_role() in ('admin', 'secretary'))
with check (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin delete attendance" on public.attendance for delete to authenticated
using (public.current_staff_role() = 'admin');

create policy "staff read payments" on public.payments for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff insert payments" on public.payments for insert to authenticated
with check (public.current_staff_role() in ('admin', 'secretary'));
create policy "admin update payments" on public.payments for update to authenticated
using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');
create policy "admin delete payments" on public.payments for delete to authenticated
using (public.current_staff_role() = 'admin');

create policy "staff read activity logs" on public.activity_logs for select to authenticated
using (public.current_staff_role() in ('admin', 'secretary'));
create policy "staff insert activity logs" on public.activity_logs for insert to authenticated
with check (
  public.current_staff_role() in ('admin', 'secretary')
  and (actor_id is null or actor_id = (select auth.uid()))
);

-- Seed the two initial groups without duplicating them if the seed section is rerun.
insert into public.training_groups (name, training_day, capacity)
select seed.name, seed.training_day, seed.capacity
from (values ('Groupe du samedi', 'saturday', 16), ('Groupe du dimanche', 'sunday', 16)) as seed(name, training_day, capacity)
where not exists (select 1 from public.training_groups g where g.name = seed.name);

insert into public.programs (name, description, duration_months, start_date, end_date)
select 'Informatique et bureautique',
       'Formation pratique aux outils informatiques et bureautiques.',
       4, date '2027-02-06', date '2027-06-06'
where not exists (select 1 from public.programs where name = 'Informatique et bureautique');

insert into public.program_modules (program_id, title, description, position)
select p.id, m.title, m.description, m.position
from public.programs p
cross join (values
  ('Introduction à l’informatique et aux ordinateurs', 'Découvrir l’informatique, le matériel et les logiciels.', 1),
  ('Windows et gestion des fichiers', 'Naviguer dans Windows et organiser les fichiers.', 2),
  ('Internet et recherche en ligne', 'Utiliser le Web, rechercher et télécharger des ressources.', 3),
  ('Outils Google et ChatGPT', 'Utiliser Gmail, Drive et les assistants IA de manière responsable.', 4),
  ('Microsoft Word', 'Créer et mettre en forme des documents professionnels.', 5)
) as m(title, description, position)
where p.name = 'Informatique et bureautique'
and not exists (
  select 1 from public.program_modules existing
  where existing.program_id = p.id and existing.position = m.position
);
