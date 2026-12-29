-- Add optional student profile fields without changing existing records.
alter table public.students
  add column if not exists age integer check (age is null or age > 0),
  add column if not exists gender text check (
    gender is null or gender in ('female', 'male', 'other', 'prefer_not_to_say')
  ),
  add column if not exists address text;

create index if not exists students_group_status_idx
  on public.students(group_id, status);

-- Protect group capacity and availability against stale client-side counts.
-- SECURITY DEFINER lets the trigger lock groups without granting staff group-update access.
create or replace function public.ensure_student_group_capacity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  selected_group public.training_groups%rowtype;
  active_enrollments integer;
begin
  if new.group_id is null then
    return new;
  end if;

  if auth.uid() is null or public.current_staff_role() not in ('admin', 'secretary') then
    raise exception 'A valid IFP staff role is required to assign a group.'
      using errcode = '42501';
  end if;

  select groups.*
    into selected_group
    from public.training_groups as groups
   where groups.id = new.group_id
   for update;

  if not found or not selected_group.is_active then
    raise exception 'The selected training group is unavailable.'
      using errcode = '23514';
  end if;

  if new.status = 'active' then
    select count(*)
      into active_enrollments
      from public.students as students
     where students.group_id = new.group_id
       and students.status = 'active'
       and students.id <> new.id;

    if active_enrollments >= selected_group.capacity then
      raise exception 'The selected training group is full.'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists students_enforce_group_capacity on public.students;
create trigger students_enforce_group_capacity
before insert or update of group_id, status on public.students
for each row
execute function public.ensure_student_group_capacity();

revoke all on function public.ensure_student_group_capacity() from public, anon, authenticated;
