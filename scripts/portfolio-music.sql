-- The dashboard account is separate from Auth users in this project.
create table public.portfolio_music_admins (
    user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.portfolio_music_admins enable row level security;
revoke all on public.portfolio_music_admins from anon, authenticated;
grant select on public.portfolio_music_admins to authenticated;
create policy "Music admins can check their own membership"
    on public.portfolio_music_admins for select to authenticated
    using (user_id = (select auth.uid()));

create table public.portfolio_tracks (
    id bigint generated always as identity primary key,
    file text unique not null check (file ~ '^[a-z0-9-]+[.]mp3$'),
    name text not null check (length(name) between 1 and 300),
    artist text not null default '' check (length(artist) <= 300),
    seconds integer not null check (seconds > 0),
    builtin boolean not null default false,
    hidden boolean not null default false
);
alter table public.portfolio_tracks enable row level security;
revoke all on public.portfolio_tracks from anon, authenticated;
grant select on public.portfolio_tracks to anon, authenticated;
grant insert (file, name, artist, seconds), update (hidden, name, artist)
    on public.portfolio_tracks to authenticated;
create policy "Anyone can read the music catalog" on public.portfolio_tracks
    for select to anon, authenticated using (true);
create policy "Music admins add tracks" on public.portfolio_tracks
    for insert to authenticated
    with check (exists (select 1 from public.portfolio_music_admins));
create policy "Music admins edit tracks" on public.portfolio_tracks
    for update to authenticated
    using (exists (select 1 from public.portfolio_music_admins))
    with check (exists (select 1 from public.portfolio_music_admins));

insert into public.portfolio_tracks (file, name, seconds, builtin) values
    ('midnight-snow.mp3', 'Midnight Snow', 108, true),
    ('amber-lights.mp3', 'Amber Lights', 96, true),
    ('quiet-pines.mp3', 'Quiet Pines', 122, true);
alter publication supabase_realtime add table public.portfolio_tracks;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-mp3', 'portfolio-mp3', true, 52428800, array['audio/mpeg']);

create policy "Music admins upload MP3s" on storage.objects
    for insert to authenticated with check (
        bucket_id = 'portfolio-mp3' and name ~ '^[a-f0-9]{64}[.]mp3$'
        and exists (select 1 from public.portfolio_music_admins)
    );
