-- Add program enrollment and fee data, then enforce payment receipts and balances.
alter table public.programs
  add column if not exists registration_fee integer
    check (registration_fee >= 0),
  add column if not exists training_fee integer
    check (training_fee >= 0);

alter table public.students
  add column if not exists program_id uuid references public.programs(id) on delete restrict,
  add column if not exists registration_fee integer check (registration_fee is null or registration_fee >= 0),
  add column if not exists training_fee integer check (training_fee is null or training_fee >= 0);

create index if not exists students_program_id_idx on public.students(program_id);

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
    update public.programs
       set registration_fee = coalesce(registration_fee, 500),
           training_fee = coalesce(training_fee, 2500)
     where id = sole_active_program_id;

    update public.students as students
       set program_id = sole_active_program_id,
           registration_fee = programs.registration_fee,
           training_fee = programs.training_fee
      from public.programs as programs
     where programs.id = sole_active_program_id
       and students.program_id is null;
  end if;
end;
$$;

create or replace function public.assign_student_program()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  active_program_count integer;
  sole_active_program_id uuid;
  selected_registration_fee integer;
  selected_training_fee integer;
begin
  if tg_op = 'INSERT' then
    if new.program_id is null then
      select count(*), (array_agg(id order by created_at))[1]
        into active_program_count, sole_active_program_id
        from public.programs
       where is_active;

      if active_program_count = 1 then
        new.program_id := sole_active_program_id;
      end if;
    end if;

    if new.program_id is null then
      new.registration_fee := null;
      new.training_fee := null;
    else
      select programs.registration_fee, programs.training_fee
        into selected_registration_fee, selected_training_fee
        from public.programs as programs
       where programs.id = new.program_id
         and programs.is_active;

      if not found then
        raise exception 'Choose an active IFP program for this student.'
          using errcode = '23514';
      end if;

      new.registration_fee := selected_registration_fee;
      new.training_fee := selected_training_fee;
    end if;

    return new;
  end if;

  if new.program_id is distinct from old.program_id then
    if exists (
      select 1
        from public.payments as payments
       where payments.student_id = old.id
    ) then
      raise exception 'A student program cannot be changed after payments have been recorded.'
        using errcode = '23514';
    end if;

    if new.program_id is null then
      select count(*), (array_agg(id order by created_at))[1]
        into active_program_count, sole_active_program_id
        from public.programs
       where is_active;

      if active_program_count = 1 then
        new.program_id := sole_active_program_id;
      end if;
    end if;

    if new.program_id is null then
      new.registration_fee := null;
      new.training_fee := null;
    else
      select programs.registration_fee, programs.training_fee
        into selected_registration_fee, selected_training_fee
        from public.programs as programs
       where programs.id = new.program_id
         and programs.is_active;

      if not found then
        raise exception 'Choose an active IFP program for this student.'
          using errcode = '23514';
      end if;

      new.registration_fee := selected_registration_fee;
      new.training_fee := selected_training_fee;
    end if;
  else
    new.registration_fee := old.registration_fee;
    new.training_fee := old.training_fee;
  end if;

  return new;
end;
$$;

drop trigger if exists students_assign_program on public.students;
create trigger students_assign_program
before insert or update of program_id on public.students
for each row execute function public.assign_student_program();

alter table public.payments
  add column if not exists payment_method text
    check (payment_method is null or payment_method in ('cash', 'other')),
  add column if not exists receipt_number text,
  add column if not exists recorded_by_name text,
  add column if not exists idempotency_key uuid;

create sequence if not exists public.payment_receipt_seq start with 1;

do $$
declare
  payment_row record;
  receipt_sequence bigint;
begin
  for payment_row in
    select id, paid_at
      from public.payments
     where receipt_number is null
     order by created_at, id
  loop
    receipt_sequence := nextval('public.payment_receipt_seq');
    update public.payments
       set receipt_number = 'IFP-' || to_char(payment_row.paid_at, 'YYYY') || '-' ||
         lpad(receipt_sequence::text, greatest(6, length(receipt_sequence::text)), '0')
     where id = payment_row.id;
  end loop;
end;
$$;

update public.payments
   set idempotency_key = gen_random_uuid()
 where idempotency_key is null;

alter table public.payments
  alter column receipt_number set not null,
  alter column idempotency_key set not null;

create unique index if not exists payments_receipt_number_uidx
  on public.payments(receipt_number);
create unique index if not exists payments_idempotency_key_uidx
  on public.payments(idempotency_key);

create or replace function public.prepare_student_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_program_id uuid;
  assigned_registration_fee integer;
  assigned_training_fee integer;
  fee_limit integer;
  previously_paid bigint;
  receipt_sequence bigint;
begin
  if auth.uid() is null or public.current_staff_role() not in ('admin', 'secretary') then
    raise exception 'A valid IFP staff role is required to record a payment.'
      using errcode = '42501';
  end if;

  if new.payment_method is null or new.payment_method not in ('cash', 'other') then
    raise exception 'Choose a supported payment method.'
      using errcode = '23514';
  end if;

  if new.idempotency_key is null then
    raise exception 'A payment idempotency key is required.'
      using errcode = '23514';
  end if;

  select students.program_id, students.registration_fee, students.training_fee
    into assigned_program_id, assigned_registration_fee, assigned_training_fee
    from public.students as students
   where students.id = new.student_id
   for update;

  if not found then
    raise exception 'The selected student does not exist.'
      using errcode = '23503';
  end if;

  if assigned_program_id is null then
    raise exception 'Assign a program and fee schedule before recording a payment.'
      using errcode = '23514';
  end if;

  if new.payment_type = 'registration' then
    fee_limit := assigned_registration_fee;
  elsif new.payment_type = 'training' then
    fee_limit := assigned_training_fee;
  else
    raise exception 'Choose a supported payment type.'
      using errcode = '23514';
  end if;

  if fee_limit is null then
    raise exception 'The assigned program fee schedule is unavailable.'
      using errcode = '23514';
  end if;

  select coalesce(sum(payments.amount), 0)
    into previously_paid
    from public.payments as payments
   where payments.student_id = new.student_id
     and payments.payment_type = new.payment_type;

  if previously_paid + new.amount > fee_limit then
    raise exception 'The payment exceeds the remaining amount for this fee.'
      using errcode = '23514';
  end if;

  new.recorded_by := auth.uid();
  new.recorded_by_name := coalesce(
    auth.jwt() -> 'app_metadata' ->> 'display_name',
    auth.jwt() ->> 'email',
    'IFP staff'
  );
  receipt_sequence := nextval('public.payment_receipt_seq');
  new.receipt_number := 'IFP-' || to_char(new.paid_at, 'YYYY') || '-' ||
    lpad(receipt_sequence::text, greatest(6, length(receipt_sequence::text)), '0');
  return new;
end;
$$;

drop trigger if exists payments_prepare_student_payment on public.payments;
create trigger payments_prepare_student_payment
before insert on public.payments
for each row execute function public.prepare_student_payment();

revoke all on function public.prepare_student_payment() from public, anon, authenticated;

drop policy if exists "staff insert payments" on public.payments;
create policy "staff insert payments" on public.payments for insert to authenticated
with check (
  public.current_staff_role() in ('admin', 'secretary')
  and recorded_by = (select auth.uid())
);
