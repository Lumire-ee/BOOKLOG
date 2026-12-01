-- BookLog: books 테이블 메타데이터 확장 (description, kdc_code, genre)
-- Supabase Dashboard > SQL Editor에서 실행하세요.

alter table public.books
  add column if not exists description text,
  add column if not exists kdc_code text,
  add column if not exists genre text;

create index if not exists idx_books_genre
  on public.books (genre)
  where genre is not null;
