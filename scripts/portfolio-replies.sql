-- Apply once after portfolio-music.sql and portfolio-community.sql.
begin;
create table portfolio_data.review_replies (
    review_id bigint primary key references portfolio_data.reviews(id) on delete cascade,
    body text not null check (char_length(body) between 1 and 1200 and body ~ '[^[:space:]]'),
    updated_at timestamptz not null default now()
);
alter table portfolio_data.review_replies enable row level security;
revoke all on portfolio_data.review_replies from public, anon, authenticated;
grant select on portfolio_data.review_replies to anon, authenticated;
grant insert(review_id,body), update(body,updated_at) on portfolio_data.review_replies to authenticated;

create policy read_visible_replies on portfolio_data.review_replies
    for select to anon, authenticated using (
        exists (select 1 from portfolio_data.reviews r where r.id = review_id and not r.hidden)
    );
create policy admins_insert_replies on portfolio_data.review_replies
    for insert to authenticated with check (
        exists (select 1 from public.portfolio_music_admins where user_id = (select auth.uid()))
        and exists (select 1 from portfolio_data.reviews r where r.id = review_id and not r.hidden)
    );
create policy admins_edit_replies on portfolio_data.review_replies
    for update to authenticated using (
        exists (select 1 from public.portfolio_music_admins where user_id = (select auth.uid()))
        and exists (select 1 from portfolio_data.reviews r where r.id = review_id and not r.hidden)
    ) with check (
        exists (select 1 from public.portfolio_music_admins where user_id = (select auth.uid()))
        and exists (select 1 from portfolio_data.reviews r where r.id = review_id and not r.hidden)
    );

-- Keep the original reviews RPC compatible with older portfolio pages.
create function public.portfolio_review_threads(p_before bigint default null)
returns table(id bigint, name text, rating integer, comment text, created_at timestamptz,
              reply text, replied_at timestamptz)
language sql stable security invoker set search_path = '' as $$
    select r.id, r.name, r.rating, r.comment, r.created_at, a.body, a.updated_at
    from public.portfolio_reviews(p_before) r
    left join portfolio_data.review_replies a on a.review_id = r.id
    order by r.id desc;
$$;

create function public.portfolio_reply_save(p_review_id bigint, p_body text)
returns table(reply text, replied_at timestamptz)
language sql security invoker set search_path = '' as $$
    insert into portfolio_data.review_replies as a (review_id,body)
    values (p_review_id,btrim(p_body))
    on conflict (review_id) do update set body = excluded.body, updated_at = now()
    returning a.body, a.updated_at;
$$;
revoke execute on function public.portfolio_reply_save(bigint,text),
    public.portfolio_review_threads(bigint) from public, anon, authenticated;
grant execute on function public.portfolio_review_threads(bigint) to anon, authenticated;
grant execute on function public.portfolio_reply_save(bigint,text) to authenticated;
notify pgrst, 'reload schema';
commit;
