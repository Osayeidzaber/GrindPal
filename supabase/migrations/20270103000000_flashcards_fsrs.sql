-- FSRS memory state per flashcard (src/lib/fsrs.ts). Existing Leitner cards start from their box's gap.
alter table public.flashcards
  add column stability    real check (stability > 0),
  add column difficulty   real check (difficulty between 1 and 10),
  add column last_reviewed date;

update public.flashcards
   set stability = (array[1, 2, 4, 7, 14])[box], difficulty = 5, last_reviewed = due_on - (array[1, 2, 4, 7, 14])[box]
 where box > 1;
