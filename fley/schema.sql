-- FLEY 2026: run ONLY in a NEW, separate Supabase project.
-- No service-role credentials are used by the browser.
create table if not exists public.fley_choices (
  category_id integer not null,
  nominee text not null,
  primary key (category_id, nominee)
);
insert into public.fley_choices (category_id, nominee) values
(1, 'НН Maronnix'),
(1, 'Akirakume'),
(1, 'Balabol'),
(1, 'Cloury'),
(1, 'Dony_zq'),
(1, 'Izumrudik'),
(1, 'Qusti'),
(1, 'Rezo1n'),
(2, 'Dub Together'),
(2, 'Garry’s Mod'),
(2, 'Gartic Phone'),
(2, 'Gartic.io'),
(2, 'Grand Theft Auto V'),
(2, 'PEAK'),
(3, 'Марон'),
(3, 'Akirakume'),
(3, 'Awal'),
(3, 'Maronn Studios'),
(3, 'Maronnix'),
(3, 'Nodben'),
(3, 'Rezo1n'),
(3, 'Thesameone'),
(4, 'Брат Flourin’a'),
(4, 'Akirakume'),
(4, 'Balabol'),
(4, 'Eozik'),
(4, 'Izumrudik'),
(4, 'Liwersi'),
(4, 'Maronnix Prime'),
(4, 'Qusti'),
(4, 'Rezo1n'),
(5, 'Akirakume'),
(5, 'Dony_zq'),
(5, 'Maronnix'),
(5, 'Negativchik'),
(5, 'Nodben'),
(5, 'Otmorozik'),
(5, 'Qusti'),
(5, 'Rezo1n'),
(6, 'Eozik vs Liwersi'),
(6, 'Flourin vs Cloury'),
(6, 'Flourin vs Eozik, Qusti'),
(6, 'Flourin vs Fines Stark, Denis_185'),
(6, 'Flourin vs Izumrudik'),
(7, '67'),
(7, '123'),
(7, 'Вот такие дела собачка'),
(7, 'Теодор Пидерсон'),
(7, 'У меня печку спиздили'),
(7, 'Я тебя могну'),
(8, 'Турнир 2v2 NJDC-2026'),
(8, 'Awal'),
(8, 'CYBERSHOKE Матчи'),
(8, 'FLARE 2026'),
(8, 'Minecraft Сервер'),
(8, 'THE FLASH: REBORN'),
(9, 'Awal'),
(9, 'Balabol'),
(9, 'Hasan'),
(9, 'Negativchik'),
(9, 'Otmorozik'),
(9, 'Stay'),
(10, 'Нурбакет'),
(10, 'Nodben "адам казер"'),
(10, 'Nodben без инета'),
(10, 'Nodben вебка'),
(10, 'Nodben ДРО/Аура'),
(10, 'Nodben Майлз Моралес'),
(10, 'Nodben пинг'),
(10, 'Noden'),
(11, 'Dony_zq'),
(12, 'Dony_zq и Лера'),
(12, 'Dony_zq и Nodben'),
(12, 'Eozik и Соня'),
(12, 'Flourin и Правая рука'),
(12, 'Izumrudik и JoJo'),
(12, 'Maronnix и Sweetie Fox'),
(12, 'Qusti и Даша'),
(13, 'Выступление Izumrudik’a на ПОЗОР ГОДА'),
(13, 'РП от Nodben в ДРО'),
(13, 'Awal всех кинул'),
(13, 'Flourin киданул Awal’a'),
(13, 'Flourin поставил Лёху на аву'),
(14, 'Akirakume'),
(14, 'Dony_zq'),
(14, 'Eozik'),
(14, 'Flourin'),
(14, 'Izumrudik'),
(14, 'Maronnix'),
(14, 'Nodben'),
(14, 'Qusti'),
(16, 'Akirakume'),
(16, 'Dony_zq'),
(16, 'Eozik'),
(16, 'Flourin'),
(16, 'Qusti'),
(17, '5opka'),
(17, 'Akirakume'),
(17, 'Buster'),
(17, 'Dangerlyoha'),
(17, 'Deepins'),
(17, 'Gaidylian'),
(17, 'IShowSpeed'),
(17, 'Sasavot'),
(17, 'StRoGo'),
(17, 'Zloyn'),
(18, 'Взорвали дом Awal’a'),
(18, 'Играем в PEAK'),
(18, 'История повторяется'),
(18, 'Обычное лобби Meccha Chameleon'),
(18, 'Прошли миссию в GTA V'),
(19, 'Akirakume'),
(19, 'Awal'),
(19, 'Nodben'),
(19, 'Qusti'),
(19, 'SoundCloud Bot'),
(19, 'VKMusic Bot'),
(19, 'YouTubeMusic Bot')
on conflict do nothing;

create table if not exists public.fley_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id integer not null,
  nominee text not null,
  primary key (user_id, category_id),
  foreign key (category_id, nominee) references public.fley_choices(category_id, nominee)
);
create table if not exists public.fley_poll (
  user_id uuid primary key references auth.users(id) on delete cascade,
  year integer not null check (year in (2026, 2027, 2028, 2029))
);
alter table public.fley_choices enable row level security;
alter table public.fley_votes enable row level security;
alter table public.fley_poll enable row level security;
grant usage on schema public to authenticated;
grant select, insert, update on public.fley_votes, public.fley_poll to authenticated;
-- Each account can see and change only its own answers.
drop policy if exists "fley own votes" on public.fley_votes;
create policy "fley own votes" on public.fley_votes for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "fley own poll" on public.fley_poll;
create policy "fley own poll" on public.fley_poll for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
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
