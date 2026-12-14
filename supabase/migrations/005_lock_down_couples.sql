-- 005: 대기 중인 초대 코드 공개 조회·가로채기 차단, 가계부 기록은 내 커플에만
-- 초대 코드 조회·연결은 서버(/api/couple/join, 관리자 권한)에서만 한다.
begin;

-- couples: 구성원만 조회. 대기 중인 초대도 외부 공개 안 함
drop policy if exists "Anyone can view pending couples by invite code" on public.couples;
drop policy if exists "Couple members can view couple info" on public.couples;
create policy "Couple members can view couple info" on public.couples
  for select using (auth.uid() = user1_id or auth.uid() = user2_id);

-- couples: 사용자가 직접 수정하는 경로 없음 (연결은 서버에서)
drop policy if exists "Users can update couples when joining" on public.couples;
drop policy if exists "Couple members can update couple info" on public.couples;

-- financial_records: 내 기록을 내가 속한 커플에만 넣고 고칠 수 있음
drop policy if exists "Users can insert own financial records" on public.financial_records;
create policy "Users can insert own financial records" on public.financial_records
  for insert with check (
    auth.uid() = user_id
    and exists (select 1 from public.couples c
                where c.id = couple_id and (c.user1_id = auth.uid() or c.user2_id = auth.uid()))
  );

drop policy if exists "Users can update own financial records" on public.financial_records;
create policy "Users can update own financial records" on public.financial_records
  for update using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.couples c
                where c.id = couple_id and (c.user1_id = auth.uid() or c.user2_id = auth.uid()))
  );

commit;
