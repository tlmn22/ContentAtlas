-- Facebook post drafts prepared by the social agent (/admin/social). Nothing is
-- posted automatically: an admin edits the text, copies it, downloads the image,
-- posts it by hand, then marks the draft as posted.

create table social_posts (
  id          bigint generated always as identity primary key,
  kind        text not null,                        -- 'weekly' | 'new' | 'multi'
  ref_key     text not null unique,                 -- one draft per event, e.g. 'weekly:2026-12-07'
  title       text not null,                        -- label for the admin list
  facts       jsonb not null,                       -- what the text and the image are built from
  body        text not null,                        -- the post text (editable)
  link_url    text,
  ai_written  boolean not null default false,       -- true = written by Claude, false = template
  status      text not null default 'draft'
              check (status in ('draft', 'posted', 'dismissed')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  posted_at   timestamptz
);

create index social_posts_status_idx on social_posts (status, created_at desc);

alter table social_posts enable row level security;

-- Most-played movies (own embedded player) within a time window, e.g. last week.
create or replace function top_played_movies_between(
  from_ts timestamptz,
  to_ts timestamptz,
  result_limit int default 5
)
returns table (
  id           bigint,
  slug         text,
  title        text,
  title_mn     text,
  year         integer,
  poster_path  text,
  play_count   bigint
)
language sql
stable
as $$
  select m.id, m.slug, m.title, m.title_mn, m.year, m.poster_path,
         count(mp.id) as play_count
  from movie_plays mp
  join movies m on m.id = mp.movie_id
  where mp.played_at >= from_ts and mp.played_at < to_ts
  group by m.id
  order by play_count desc, m.id
  limit result_limit;
$$;

-- Movies recapped by several different channels, most channels first.
create or replace function movies_by_channel_count(
  min_channels int default 3,
  result_limit int default 20
)
returns table (
  movie_id       bigint,
  channel_count  bigint,
  last_published timestamptz
)
language sql
stable
as $$
  select v.movie_id,
         count(distinct v.channel_id) as channel_count,
         max(v.published_at) as last_published
  from videos v
  where v.movie_id is not null and v.is_available
  group by v.movie_id
  having count(distinct v.channel_id) >= min_channels
  order by channel_count desc, last_published desc
  limit result_limit;
$$;
