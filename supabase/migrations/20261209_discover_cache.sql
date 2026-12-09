-- BookLog 도서 추천/인기 대출 일일 캐시 테이블
-- 도서관 정보나루(data4library.kr)는 일 1회(전일 기준) 갱신되므로
-- 하루 1회 백그라운드 순차 동기화 후 DB에서 즉시 응답합니다.

create table if not exists public.discover_cache (
  cache_key text primary key,
  data_date text not null,
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_discover_cache_data_date
  on public.discover_cache (data_date);

-- 백엔드 service_role 전용 테이블 (클라이언트 직접 접근 차단)
alter table public.discover_cache enable row level security;
