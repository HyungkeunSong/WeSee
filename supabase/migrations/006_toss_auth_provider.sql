-- 006: 앱인토스 계정 구분. 토스 사용자는 이메일 계정이 없고 식별키로 만든 내부 계정이다.
-- 기존 행은 전부 웹(이메일) 가입자.
alter table public.profiles
  add column if not exists auth_provider text not null default 'email'
  check (auth_provider in ('email', 'toss'));
