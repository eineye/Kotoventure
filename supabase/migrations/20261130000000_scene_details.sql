-- Keep everything the app uses for a mission on the server, so admin edits are not lost:
--   scenes: time & cost estimate (est), conditions (requires), photo search query (photo)
--   courses: season and entry routes (ways to arrive for regional missions)
alter table public.scenes  add column if not exists est      jsonb;
alter table public.scenes  add column if not exists requires jsonb;
alter table public.scenes  add column if not exists photo    jsonb;
alter table public.courses add column if not exists season   text;
alter table public.courses add column if not exists routes   jsonb;
