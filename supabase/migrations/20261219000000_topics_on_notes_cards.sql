-- Flashcards need a subject and a topic: what the cards are about, so they can be made (and reviewed) per topic.
alter table public.notes add column if not exists topic text check (topic is null or char_length(topic) between 1 and 80);
alter table public.flashcards add column if not exists topic text check (topic is null or char_length(topic) between 1 and 80);
create index if not exists flashcards_topic on public.flashcards (user_id, subject_id, topic);
