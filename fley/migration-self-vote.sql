-- Run only in the separate FLEY project. Existing votes are not deleted.
-- An organiser must link each account to its actual nominee aliases before it can vote.
create table if not exists public.fley_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  aliases text[] not null check (cardinality(aliases) > 0 and array_position(aliases, '') is null)
);
alter table public.fley_identities enable row level security;
grant select on public.fley_identities to authenticated;
drop policy if exists "fley own identity" on public.fley_identities;
create policy "fley own identity" on public.fley_identities for select to authenticated using (auth.uid() = user_id);

create or replace function public.fley_check_vote() returns trigger
language plpgsql security definer set search_path = public, pg_catalog as $$
declare names text[]; alias text;
begin
  if new.category_id = 15 then raise exception 'Номинация АФК ГОДА закрыта.'; end if;
  select aliases into names from public.fley_identities where user_id = new.user_id;
  if names is null then
    raise exception 'Организатор должен подтвердить ваш аккаунт перед голосованием.';
  end if;
  foreach alias in array names loop
    if length(trim(alias)) > 0 and position(lower(alias) in lower(new.nominee)) > 0 then
      raise exception 'За себя голосовать нельзя.';
    end if;
  end loop;
  return new;
end $$;
drop trigger if exists fley_check_vote_before_write on public.fley_votes;
create trigger fley_check_vote_before_write before insert or update on public.fley_votes
for each row execute function public.fley_check_vote();
