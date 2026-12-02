-- ═══════════════════════════════════════════════════════════════════
-- New guidebook topic "payment" (💳 결제): how visitors pay for transport, food,
-- shopping and lodging. Run this before uploading the new knowledge cards
-- (admin → 시드 업로드).
-- ═══════════════════════════════════════════════════════════════════
alter table public.cards drop constraint if exists cards_topic_check;
alter table public.cards add constraint cards_topic_check
  check (topic in ('transport','lodging','food','money','etiquette','law','weather','medical','payment'));
