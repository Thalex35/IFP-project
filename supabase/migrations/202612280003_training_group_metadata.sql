-- Add generated group codes and explicit program assignment without changing existing enrollments.
create sequence if not exists public.training_group_code_seq start with 1;

alter table public.training_groups
  add column if not exists group_code text,
  add column if not exists program_id uuid references public.programs(id) on delete set null;

do $$
declare
  group_row record;
begin
  for group_row in
    select id
      from public.training_groups
     where group_code is null
     order by created_at, id
  loop
    update public.training_groups
       set group_code = 'IFP-GRP-' || lpad(nextval('public.training_group_code_seq')::text, 4, '0')
     where id = group_row.id;
  end loop;
end;
$$;

alter table public.training_groups
  alter column group_code set default (
    'IFP-GRP-' || lpad(nextval('public.training_group_code_seq')::text, 4, '0')
  ),
  alter column group_code set not null;

create unique index if not exists training_groups_group_code_uidx
  on public.training_groups(group_code);
grant usage, select on sequence public.training_group_code_seq to authenticated;

do $$
declare
  active_program_count integer;
  sole_active_program_id uuid;
begin
  select count(*), (array_agg(id order by created_at))[1]
    into active_program_count, sole_active_program_id
    from public.programs
   where is_active;

  if active_program_count = 1 then
    update public.training_groups
       set program_id = sole_active_program_id
     where program_id is null;
  end if;
end;
$$;
