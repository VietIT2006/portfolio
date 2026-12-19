-- Run once in the portfolio project's SQL editor. Keep portfolio_data out
-- of the Data API exposed schemas. The public RPCs return no visitor IDs.
begin;
create schema portfolio_data;
revoke all on schema portfolio_data from public;
grant usage on schema portfolio_data to anon, authenticated;

create table portfolio_data.daily (
    day date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
    visitor uuid not null,
    views integer not null default 1 check (views > 0),
    primary key(day, visitor)
);
create table portfolio_data.reviews (
    id bigint generated always as identity primary key,
    visitor uuid not null,
    name text not null check (char_length(name) between 1 and 60 and name ~ '[^[:space:]]'),
    rating integer not null check (rating between 1 and 5),
    comment text not null default '' check (char_length(comment) <= 1200),
    created_at timestamptz not null default now(),
    hidden boolean not null default false
);
create unique index one_review_per_browser_day on portfolio_data.reviews
    (visitor, ((created_at at time zone 'Asia/Ho_Chi_Minh')::date));

alter table portfolio_data.daily enable row level security;
alter table portfolio_data.reviews enable row level security;
grant select, insert(visitor), update(views) on portfolio_data.daily to anon, authenticated;
grant select(id,name,rating,comment,created_at,hidden), insert(visitor,name,rating,comment)
    on portfolio_data.reviews to anon, authenticated;
create policy count_visitors on portfolio_data.daily for select to anon, authenticated using (true);
create policy record_visitor on portfolio_data.daily for insert to anon, authenticated
    with check (day = (now() at time zone 'Asia/Ho_Chi_Minh')::date and views = 1);
create policy increment_views on portfolio_data.daily for update to anon, authenticated
    using (day = (now() at time zone 'Asia/Ho_Chi_Minh')::date)
    with check (day = (now() at time zone 'Asia/Ho_Chi_Minh')::date);
create policy read_visible on portfolio_data.reviews for select to anon, authenticated using (not hidden);
create policy add_review on portfolio_data.reviews for insert to anon, authenticated with check (not hidden);

create function public.portfolio_visit(p_visitor uuid) returns void
language sql security invoker set search_path = '' as $$
    insert into portfolio_data.daily as d (visitor) values (p_visitor)
    on conflict (day,visitor) do update set views = d.views + 1;
$$;

create function public.portfolio_stats(p_days integer default 7) returns jsonb
language sql stable security invoker set search_path = '' as $$
    with bounds as (
        select (now() at time zone 'Asia/Ho_Chi_Minh')::date as today,
               case when p_days in (7,30,90) then p_days else 7 end as days
    ), period as (
        select day, visitor, views from portfolio_data.daily, bounds
        where day between today - (days - 1) and today
    ), series as (
        select today - n as day, count(p.visitor) as visitors, coalesce(sum(p.views),0) as views
        from bounds cross join lateral generate_series(0,days-1) n
        left join period p on p.day = today - n
        group by today - n
    )
    select jsonb_build_object(
        'daily', (select jsonb_agg(s order by s.day) from series s),
        'visitors', (select count(distinct visitor) from period),
        'views', (select coalesce(sum(views),0) from period),
        'total', (select count(distinct visitor) from portfolio_data.daily),
        'reviews', (select count(id) from portfolio_data.reviews where not hidden),
        'average', (select round(avg(rating),1) from portfolio_data.reviews where not hidden)
    );
$$;

create function public.portfolio_reviews(p_before bigint default null)
returns table(id bigint, name text, rating integer, comment text, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$
    select r.id,r.name,r.rating,r.comment,r.created_at from portfolio_data.reviews r
    where not r.hidden and (p_before is null or r.id < p_before)
    order by r.id desc limit 20;
$$;

create function public.portfolio_review_add(p_visitor uuid, p_name text, p_rating integer, p_comment text)
returns table(id bigint, name text, rating integer, comment text, created_at timestamptz)
language sql security invoker set search_path = '' as $$
    insert into portfolio_data.reviews as r (visitor,name,rating,comment)
    values (p_visitor,btrim(p_name),p_rating,btrim(coalesce(p_comment,'')))
    returning r.id,r.name,r.rating,r.comment,r.created_at;
$$;
revoke execute on function public.portfolio_visit(uuid), public.portfolio_stats(integer),
    public.portfolio_reviews(bigint), public.portfolio_review_add(uuid,text,integer,text) from public;
grant execute on function public.portfolio_visit(uuid), public.portfolio_stats(integer),
    public.portfolio_reviews(bigint), public.portfolio_review_add(uuid,text,integer,text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
