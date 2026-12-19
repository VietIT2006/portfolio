-- Run once after portfolio-replies.sql. Keep the existing row policies and old RPCs.
begin;
create function portfolio_data.valid_gif(g bytea) returns boolean
language sql immutable strict security invoker set search_path = '' as $$
    select case when octet_length(g) between 35 and 2097152 then
        substr(g,1,6) in ('GIF87a'::bytea,'GIF89a'::bytea)
        and get_byte(g,6) + 256*get_byte(g,7) between 1 and 1600
        and get_byte(g,8) + 256*get_byte(g,9) between 1 and 1600
        and get_byte(g,octet_length(g)-1) = 59
    else false end;
$$;
revoke all on function portfolio_data.valid_gif(bytea) from public;
grant execute on function portfolio_data.valid_gif(bytea) to anon, authenticated;

alter table portfolio_data.reviews add column gif bytea check (portfolio_data.valid_gif(gif));
alter table portfolio_data.review_replies
    add column gif bytea check (portfolio_data.valid_gif(gif)),
    drop constraint review_replies_body_check,
    add constraint reply_content_check check (
        char_length(body) <= 1200 and (body ~ '[^[:space:]]' or gif is not null)
    );
grant select(gif), insert(gif) on portfolio_data.reviews to anon, authenticated;
grant insert(gif), update(gif) on portfolio_data.review_replies to authenticated;

-- Fetch only attachment flags while paging, then request the visible GIFs individually.
create function public.portfolio_threads_v2(p_before bigint default null)
returns table(id bigint, name text, rating integer, comment text, created_at timestamptz,
              reply text, replied_at timestamptz, has_gif boolean, reply_has_gif boolean)
language sql stable security invoker set search_path = '' as $$
    select r.id,r.name,r.rating,r.comment,r.created_at,a.body,a.updated_at,
           r.gif is not null,a.gif is not null
    from portfolio_data.reviews r
    left join portfolio_data.review_replies a on a.review_id = r.id
    where not r.hidden and (p_before is null or r.id < p_before)
    order by r.id desc limit 20;
$$;

create function public.portfolio_review_gif(p_review_id bigint, p_reply boolean)
returns text language sql stable security invoker set search_path = '' as $$
    select encode(case when p_reply then a.gif else r.gif end, 'base64')
    from portfolio_data.reviews r
    left join portfolio_data.review_replies a on a.review_id = r.id
    where r.id = p_review_id and not r.hidden;
$$;

create function public.portfolio_review_add_v2(p_visitor uuid, p_name text, p_rating integer, p_comment text, p_gif text)
returns table(id bigint, name text, rating integer, comment text, created_at timestamptz, has_gif boolean)
language sql security invoker set search_path = '' as $$
    insert into portfolio_data.reviews as r (visitor,name,rating,comment,gif)
    values (p_visitor,btrim(p_name),p_rating,btrim(coalesce(p_comment,'')),decode(p_gif,'base64'))
    returning r.id,r.name,r.rating,r.comment,r.created_at,r.gif is not null;
$$;

create function public.portfolio_reply_save_v2(p_review_id bigint, p_body text, p_gif text)
returns table(reply text, replied_at timestamptz, reply_has_gif boolean)
language sql security invoker set search_path = '' as $$
    insert into portfolio_data.review_replies as a (review_id,body,gif)
    values (p_review_id,btrim(p_body),decode(p_gif,'base64'))
    on conflict (review_id) do update set body = excluded.body, gif = excluded.gif, updated_at = now()
    returning a.body,a.updated_at,a.gif is not null;
$$;

revoke execute on function public.portfolio_threads_v2(bigint), public.portfolio_review_gif(bigint,boolean),
    public.portfolio_review_add_v2(uuid,text,integer,text,text), public.portfolio_reply_save_v2(bigint,text,text)
    from public, anon, authenticated;
grant execute on function public.portfolio_threads_v2(bigint), public.portfolio_review_gif(bigint,boolean),
    public.portfolio_review_add_v2(uuid,text,integer,text,text) to anon, authenticated;
grant execute on function public.portfolio_reply_save_v2(bigint,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
