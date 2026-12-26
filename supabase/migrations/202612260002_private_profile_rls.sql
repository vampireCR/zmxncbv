-- Apple Book privacy and least-privilege RLS hardening.
-- Apply after 202612260001_e2ee_realtime_rate_limits.sql.
-- This migration moves previously public private profile data into owner-only user state,
-- then exposes only visibility-filtered blog content through a SECURITY DEFINER RPC.
begin;

-- The client already depends on this table. Create the canonical shape only when absent.
create table if not exists public.applebook_user_state (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now()
);

-- Migrate the fields that must never be present in a profile row read by other members.
insert into public.applebook_user_state(user_id, data, updated_at)
select p.id,
       jsonb_build_object(
         'privateProfile',
         jsonb_strip_nulls(jsonb_build_object(
           'phone', p.app_data->'phone',
           'saved', p.app_data->'saved',
           'blogs', p.app_data->'blogs',
           'blogLikes', p.app_data->'blogLikes',
           'blogComments', p.app_data->'blogComments',
           'seenv', p.app_data->'seenv'
         ))
       ), now()
from public.profiles p
where p.app_data ?| array['phone','saved','blogs','blogLikes','blogComments','seenv']
on conflict (user_id) do update
set data = coalesce(public.applebook_user_state.data, '{}'::jsonb)
          || jsonb_build_object(
               'privateProfile',
               coalesce(public.applebook_user_state.data->'privateProfile', '{}'::jsonb)
               || coalesce(excluded.data->'privateProfile', '{}'::jsonb)
             ),
    updated_at = now();

update public.profiles
set app_data = coalesce(app_data, '{}'::jsonb)
               - 'phone' - 'saved' - 'blogs' - 'blogLikes' - 'blogComments' - 'seenv';

create or replace function public.applebook_are_friends(p_other uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = auth.uid() and f.recipient_id = p_other)
        or (f.recipient_id = auth.uid() and f.requester_id = p_other))
  );
$$;
revoke all on function public.applebook_are_friends(uuid) from public, anon;
grant execute on function public.applebook_are_friends(uuid) to authenticated;

create or replace function public.applebook_can_view_profile(p_profile_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_profile_id = auth.uid() or exists (
    select 1 from public.profiles p
    where p.id = p_profile_id
      and (
        coalesce(p.app_data->>'vis', 'all') in ('all','public')
        or (coalesce(p.app_data->>'vis', 'all') = 'friends' and public.applebook_are_friends(p_profile_id))
        or p.role in ('owner','ceo','deputy_ceo','admin','moderator')
      )
  );
$$;
revoke all on function public.applebook_can_view_profile(uuid) from public, anon;
grant execute on function public.applebook_can_view_profile(uuid) to authenticated;

create or replace function public.applebook_is_staff()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles p
    where p.id = auth.uid() and p.role in ('owner','ceo','deputy_ceo','admin','moderator'));
$$;
revoke all on function public.applebook_is_staff() from public, anon;
grant execute on function public.applebook_is_staff() to authenticated;

create or replace function public.applebook_can_read_content(p_owner uuid, p_kind text, p_data jsonb)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select p_owner = auth.uid()
    or (p_kind = 'post' and coalesce(p_data->>'st','ok') = 'hold' and public.applebook_is_staff())
    or (not (p_kind = 'post' and coalesce(p_data->>'st','ok') = 'hold')
        and public.applebook_can_view_profile(p_owner));
$$;
revoke all on function public.applebook_can_read_content(uuid,text,jsonb) from public, anon;
grant execute on function public.applebook_can_read_content(uuid,text,jsonb) to authenticated;

-- Return only blogs visible to the requesting user; private phone, saved data, and private
-- blog records stay inside the owner-only applebook_user_state row.
create or replace function public.applebook_visible_blog_extras()
returns table(profile_id uuid, blogs jsonb, blog_likes jsonb, blog_comments jsonb)
language sql stable security definer
set search_path = ''
as $$
  with private_data as (
    select p.id as profile_id,
           case when jsonb_typeof(us.data #> '{privateProfile,blogs}') = 'array'
                then us.data #> '{privateProfile,blogs}' else '[]'::jsonb end as blog_array,
           case when jsonb_typeof(us.data #> '{privateProfile,blogLikes}') = 'array'
                then us.data #> '{privateProfile,blogLikes}' else '[]'::jsonb end as likes_array,
           case when jsonb_typeof(us.data #> '{privateProfile,blogComments}') = 'array'
                then us.data #> '{privateProfile,blogComments}' else '[]'::jsonb end as comments_array
    from public.profiles p
    left join public.applebook_user_state us on us.user_id = p.id
  ), visible as (
    select d.profile_id, b.value as blog
    from private_data d
    cross join lateral jsonb_array_elements(d.blog_array) b(value)
    where public.applebook_can_view_profile(d.profile_id)
      and (d.profile_id = auth.uid()
       or coalesce(b.value->>'v','public') = 'public'
       or (coalesce(b.value->>'v','public') = 'friends' and public.applebook_are_friends(d.profile_id)))
  )
  select d.profile_id,
         coalesce((select jsonb_agg(v.blog) from visible v where v.profile_id = d.profile_id), '[]'::jsonb),
         coalesce((
           select jsonb_agg(l.value)
           from jsonb_array_elements(d.likes_array) l(value)
           where exists (
             select 1 from visible v
             where v.profile_id = d.profile_id and v.blog->>'id' = l.value #>> '{}'
           )
         ), '[]'::jsonb),
         coalesce((
           select jsonb_agg(c.value)
           from jsonb_array_elements(d.comments_array) c(value)
           where exists (
             select 1 from visible v
             where v.profile_id = d.profile_id and v.blog->>'id' = c.value->>'e'
           )
         ), '[]'::jsonb)
  from private_data d
  where auth.uid() is not null;
$$;
revoke all on function public.applebook_visible_blog_extras() from public, anon;
grant execute on function public.applebook_visible_blog_extras() to authenticated;

-- Profiles: users may discover public profiles and friends, but private app_data fields are no longer here.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname='public' and tablename='profiles' loop
    execute format('drop policy if exists %I on public.profiles', r.policyname);
  end loop;
end $$;
alter table public.profiles enable row level security;
revoke all on public.profiles from anon;
revoke insert, delete, update on public.profiles from authenticated;
grant select on public.profiles to authenticated;
grant update (bio,status,interest,app_data) on public.profiles to authenticated;
create policy "Members read visible profiles" on public.profiles
  for select to authenticated using (public.applebook_can_view_profile(id));
create policy "Members update own public profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Keep role and account-verification fields server-managed, even though app_data is editable.
create or replace function public.applebook_protect_profile_privileges()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon','authenticated') then
    new.role := old.role;
    new.app_data := (
      coalesce(new.app_data, '{}'::jsonb)
        - 'phone' - 'saved' - 'blogs' - 'blogLikes' - 'blogComments' - 'seenv'
    ) || jsonb_strip_nulls(jsonb_build_object(
           'verified', old.app_data->'verified',
           'accountState', old.app_data->'accountState'
         ));
  end if;
  return new;
end;
$$;
drop trigger if exists applebook_protect_profile_privileges on public.profiles;
create trigger applebook_protect_profile_privileges
before update on public.profiles
for each row execute function public.applebook_protect_profile_privileges();
revoke all on function public.applebook_protect_profile_privileges() from public, anon, authenticated;

-- Friend requests: only the requester may create a pending request; only the recipient may answer.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname='public' and tablename='friendships' loop
    execute format('drop policy if exists %I on public.friendships', r.policyname);
  end loop;
end $$;
alter table public.friendships enable row level security;
revoke all on public.friendships from anon;
revoke update on public.friendships from authenticated;
grant select, insert, delete on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
create policy "Members read own friendships" on public.friendships for select to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());
create policy "Members create pending requests" on public.friendships for insert to authenticated
  with check (requester_id = auth.uid() and recipient_id <> auth.uid() and status = 'pending');
create policy "Recipients answer pending requests" on public.friendships for update to authenticated
  using (recipient_id = auth.uid() and status = 'pending')
  with check (recipient_id = auth.uid() and status in ('accepted','rejected'));
create policy "Participants remove friendships" on public.friendships for delete to authenticated
  using (requester_id = auth.uid() or recipient_id = auth.uid());

-- Private per-user app state, notes, hidden-message IDs and reports.
do $$ declare r record; begin
  for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_user_state' loop
    execute format('drop policy if exists %I on public.applebook_user_state', r.policyname);
  end loop;
end $$;
alter table public.applebook_user_state enable row level security;
revoke all on public.applebook_user_state from anon;
grant select, insert, update, delete on public.applebook_user_state to authenticated;
create policy "Users access only their own private state" on public.applebook_user_state
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Content, reactions and site configuration.
do $$ declare r record; begin
  if to_regclass('public.applebook_content') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_content' loop
      execute format('drop policy if exists %I on public.applebook_content', r.policyname);
    end loop;
    alter table public.applebook_content enable row level security;
    revoke all on public.applebook_content from anon;
    grant select, insert, update, delete on public.applebook_content to authenticated;
    create policy "Members read visible owner content" on public.applebook_content for select to authenticated
      using (public.applebook_can_read_content(owner_id, kind, data));
    create policy "Owners create content" on public.applebook_content for insert to authenticated
      with check (owner_id = auth.uid());
    create policy "Owners update content" on public.applebook_content for update to authenticated
      using (owner_id = auth.uid()) with check (owner_id = auth.uid());
    create policy "Owners delete content" on public.applebook_content for delete to authenticated
      using (owner_id = auth.uid());
  end if;
  if to_regclass('public.applebook_interactions') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_interactions' loop
      execute format('drop policy if exists %I on public.applebook_interactions', r.policyname);
    end loop;
    alter table public.applebook_interactions enable row level security;
    revoke all on public.applebook_interactions from anon;
    grant select, insert, delete on public.applebook_interactions to authenticated;
    create policy "Members read visible interactions" on public.applebook_interactions for select to authenticated
      using (exists (select 1 from public.applebook_content c where c.id::text = object_id::text and public.applebook_can_read_content(c.owner_id,c.kind,c.data)));
    create policy "Members create their own interactions" on public.applebook_interactions for insert to authenticated
      with check (actor_id = auth.uid() and exists (select 1 from public.applebook_content c where c.id::text = object_id::text and public.applebook_can_read_content(c.owner_id,c.kind,c.data)));
    create policy "Members delete own interactions" on public.applebook_interactions for delete to authenticated
      using (actor_id = auth.uid());
  end if;
  if to_regclass('public.applebook_message_reactions') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_message_reactions' loop
      execute format('drop policy if exists %I on public.applebook_message_reactions', r.policyname);
    end loop;
    alter table public.applebook_message_reactions enable row level security;
    revoke all on public.applebook_message_reactions from anon;
    revoke update on public.applebook_message_reactions from authenticated;
    grant select, insert, delete on public.applebook_message_reactions to authenticated;
    create policy "Participants read message reactions" on public.applebook_message_reactions for select to authenticated
      using (exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())));
    create policy "Participants react as themselves" on public.applebook_message_reactions for insert to authenticated
      with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id and (m.sender_id = auth.uid() or m.receiver_id = auth.uid())));
    create policy "Users remove own reactions" on public.applebook_message_reactions for delete to authenticated
      using (user_id = auth.uid());
  end if;
  if to_regclass('public.applebook_user_preferences') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_user_preferences' loop
      execute format('drop policy if exists %I on public.applebook_user_preferences', r.policyname);
    end loop;
    alter table public.applebook_user_preferences enable row level security;
    revoke all on public.applebook_user_preferences from anon;
    grant select, insert, update, delete on public.applebook_user_preferences to authenticated;
    create policy "Users manage own preferences" on public.applebook_user_preferences for all to authenticated
      using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if to_regclass('public.applebook_site_settings') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_site_settings' loop
      execute format('drop policy if exists %I on public.applebook_site_settings', r.policyname);
    end loop;
    alter table public.applebook_site_settings enable row level security;
    revoke all on public.applebook_site_settings from anon;
    grant select, insert, update on public.applebook_site_settings to authenticated;
    create policy "Authenticated members read site settings" on public.applebook_site_settings for select to authenticated using (true);
    create policy "Only owner manages site settings" on public.applebook_site_settings for all to authenticated
      using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'))
      with check (exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner'));
  end if;
end $$;

-- Feature entries are private by default; public/friends visibility is explicit.
do $$ declare r record; begin
  if to_regclass('public.applebook_features') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_features' loop
      execute format('drop policy if exists %I on public.applebook_features', r.policyname);
    end loop;
    alter table public.applebook_features enable row level security;
    revoke all on public.applebook_features from anon;
    grant select, insert, update, delete on public.applebook_features to authenticated;
    create policy "Members read visible feature entries" on public.applebook_features for select to authenticated
      using (created_by = auth.uid() or visibility = 'public' or (visibility = 'friends' and public.applebook_are_friends(created_by)));
    create policy "Members create own feature entries" on public.applebook_features for insert to authenticated
      with check (created_by = auth.uid());
    create policy "Members update own feature entries" on public.applebook_features for update to authenticated
      using (created_by = auth.uid()) with check (created_by = auth.uid());
    create policy "Members delete own feature entries" on public.applebook_features for delete to authenticated
      using (created_by = auth.uid());
  end if;
  if to_regclass('public.applebook_feature_feed') is not null then
    -- This feed is read-only product copy; never allow clients to mutate it.
    revoke insert, update, delete on public.applebook_feature_feed from anon, authenticated;
  end if;
end $$;

-- Communities: public spaces can be joined; private spaces and messages require membership.
do $$ declare r record; begin
  if to_regclass('public.applebook_communities') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_communities' loop
      execute format('drop policy if exists %I on public.applebook_communities', r.policyname);
    end loop;
    alter table public.applebook_communities enable row level security;
    revoke all on public.applebook_communities from anon;
    grant select, insert, update, delete on public.applebook_communities to authenticated;
    create policy "Members read public or joined communities" on public.applebook_communities for select to authenticated
      using (visibility = 'public' or owner_id = auth.uid() or exists (select 1 from public.applebook_community_members m where m.community_id = id and m.user_id = auth.uid()));
    create policy "Members create own communities" on public.applebook_communities for insert to authenticated
      with check (owner_id = auth.uid() and kind in ('group','channel') and visibility in ('public','private'));
    create policy "Owners update communities" on public.applebook_communities for update to authenticated
      using (owner_id = auth.uid()) with check (owner_id = auth.uid());
    create policy "Owners delete communities" on public.applebook_communities for delete to authenticated
      using (owner_id = auth.uid());
  end if;
  if to_regclass('public.applebook_community_members') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_community_members' loop
      execute format('drop policy if exists %I on public.applebook_community_members', r.policyname);
    end loop;
    alter table public.applebook_community_members enable row level security;
    revoke all on public.applebook_community_members from anon;
    revoke update on public.applebook_community_members from authenticated;
    grant select, insert, delete on public.applebook_community_members to authenticated;
    create policy "Members read own membership rows" on public.applebook_community_members for select to authenticated
      using (user_id = auth.uid());
    create policy "Members join public communities or own community" on public.applebook_community_members for insert to authenticated
      with check (user_id = auth.uid() and (
        (member_role in ('member','subscriber') and exists (select 1 from public.applebook_communities c where c.id = community_id and c.visibility = 'public'))
        or (member_role = 'owner' and exists (select 1 from public.applebook_communities c where c.id = community_id and c.owner_id = auth.uid()))
      ));
    create policy "Members leave own memberships" on public.applebook_community_members for delete to authenticated
      using (user_id = auth.uid() and member_role <> 'owner');
  end if;
  if to_regclass('public.applebook_community_messages') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='applebook_community_messages' loop
      execute format('drop policy if exists %I on public.applebook_community_messages', r.policyname);
    end loop;
    alter table public.applebook_community_messages enable row level security;
    revoke all on public.applebook_community_messages from anon;
    grant select, insert, update, delete on public.applebook_community_messages to authenticated;
    create policy "Community members read messages" on public.applebook_community_messages for select to authenticated
      using (exists (select 1 from public.applebook_community_members m where m.community_id = community_id and m.user_id = auth.uid()));
    create policy "Posting members write messages" on public.applebook_community_messages for insert to authenticated
      with check (sender_id = auth.uid() and exists (
        select 1 from public.applebook_community_members m
        where m.community_id = community_id and m.user_id = auth.uid() and m.member_role in ('owner','admin','moderator','member')
      ));
    create policy "Authors or community admins update messages" on public.applebook_community_messages for update to authenticated
      using (sender_id = auth.uid() or exists (select 1 from public.applebook_community_members m where m.community_id = community_id and m.user_id = auth.uid() and m.member_role in ('owner','admin','moderator')))
      with check (sender_id = auth.uid() or exists (select 1 from public.applebook_community_members m where m.community_id = community_id and m.user_id = auth.uid() and m.member_role in ('owner','admin','moderator')));
    create policy "Authors or community admins delete messages" on public.applebook_community_messages for delete to authenticated
      using (sender_id = auth.uid() or exists (select 1 from public.applebook_community_members m where m.community_id = community_id and m.user_id = auth.uid() and m.member_role in ('owner','admin','moderator')));
  end if;
end $$;

-- Chronicle policies honour profile visibility; no anonymous access or public writes.
do $$ declare r record; begin
  if to_regclass('public.ab_chronicle_top_friends') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='ab_chronicle_top_friends' loop execute format('drop policy if exists %I on public.ab_chronicle_top_friends', r.policyname); end loop;
    alter table public.ab_chronicle_top_friends enable row level security;
    revoke all on public.ab_chronicle_top_friends from anon;
    grant select, insert, update, delete on public.ab_chronicle_top_friends to authenticated;
    create policy "Visible profiles expose top friends" on public.ab_chronicle_top_friends for select to authenticated using (public.applebook_can_view_profile(owner_id));
    create policy "Owners manage top friends" on public.ab_chronicle_top_friends for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
  end if;
  if to_regclass('public.ab_chronicle_wall_posts') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='ab_chronicle_wall_posts' loop execute format('drop policy if exists %I on public.ab_chronicle_wall_posts', r.policyname); end loop;
    alter table public.ab_chronicle_wall_posts enable row level security;
    revoke all on public.ab_chronicle_wall_posts from anon;
    grant select, insert, delete on public.ab_chronicle_wall_posts to authenticated;
    create policy "Visible profiles expose visible wall posts" on public.ab_chronicle_wall_posts for select to authenticated
      using (moderation_status = 'visible' and public.applebook_can_view_profile(profile_id) or author_id = auth.uid() or profile_id = auth.uid());
    create policy "Members post on visible profile walls" on public.ab_chronicle_wall_posts for insert to authenticated
      with check (author_id = auth.uid() and public.applebook_can_view_profile(profile_id));
    create policy "Authors and profile owners delete wall posts" on public.ab_chronicle_wall_posts for delete to authenticated
      using (author_id = auth.uid() or profile_id = auth.uid());
  end if;
  if to_regclass('public.ab_chronicle_profile_settings') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='ab_chronicle_profile_settings' loop execute format('drop policy if exists %I on public.ab_chronicle_profile_settings', r.policyname); end loop;
    alter table public.ab_chronicle_profile_settings enable row level security;
    revoke all on public.ab_chronicle_profile_settings from anon;
    grant select, insert, update, delete on public.ab_chronicle_profile_settings to authenticated;
    create policy "Visible profiles expose Chronicle settings" on public.ab_chronicle_profile_settings for select to authenticated using (public.applebook_can_view_profile(profile_id));
    create policy "Owners manage Chronicle settings" on public.ab_chronicle_profile_settings for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());
  end if;
  if to_regclass('public.ab_chronicle_bulletins') is not null then
    for r in select policyname from pg_policies where schemaname='public' and tablename='ab_chronicle_bulletins' loop execute format('drop policy if exists %I on public.ab_chronicle_bulletins', r.policyname); end loop;
    alter table public.ab_chronicle_bulletins enable row level security;
    revoke all on public.ab_chronicle_bulletins from anon;
    grant select, insert, update, delete on public.ab_chronicle_bulletins to authenticated;
    create policy "Members read visible bulletins" on public.ab_chronicle_bulletins for select to authenticated
      using (visibility = 'public' or author_id = auth.uid() or (visibility = 'friends' and public.applebook_are_friends(author_id)));
    create policy "Members create own bulletins" on public.ab_chronicle_bulletins for insert to authenticated with check (author_id = auth.uid());
    create policy "Authors update own bulletins" on public.ab_chronicle_bulletins for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
    create policy "Authors delete own bulletins" on public.ab_chronicle_bulletins for delete to authenticated using (author_id = auth.uid());
  end if;
end $$;

commit;
