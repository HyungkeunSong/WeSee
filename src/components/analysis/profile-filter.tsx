'use client';

/**
 * 소비분석·월별로 보기의 프로필 사진 줄. 둘이서 / 나 / 배우자.
 * 칩 대신 얼굴을 눌러 고른다. 고른 사람을 한 번 더 누르면 '둘이서'로 돌아간다.
 */

export interface FilterPerson {
  id: string;
  name: string;
  avatarUrl?: string | null;
  /** 이번 달 캡처를 안 올림 → 점선 동그라미로 흐리게 */
  missing?: boolean;
}

// 사진 없는 사람의 글자 동그라미 색 (나, 배우자 순서로 고정)
const FALLBACK_COLORS = ['#3182F6', '#EC4899'];

/*
 * 애니메이션은 transform·opacity만 쓴다 (iOS Safari가 메인 스레드와 따로 부드럽게 그리는 속성).
 * filter(grayscale)·box-shadow를 transition하면 iPhone에서 중간 상태로 멈췄다가 툭 튀고(금액 카운트업과 겹칠 때),
 * 크기가 바뀌는 동안 링이 잘려 보였다 → 흑백 사진 위에 컬러 사진을 겹쳐 투명도로 바꾸고, 링도 별도 층의 투명도로 켠다.
 */
function Face({ person, index, size, on }: { person: FilterPerson; index: number; size: number; on: boolean }) {
  const initial = person.name.trim().slice(0, 1) || '?';
  const fade = 'absolute inset-0 transition-opacity duration-200 ease-out';
  return (
    <span
      className="relative flex items-center justify-center overflow-hidden rounded-full bg-gray-300 font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
    >
      {person.avatarUrl ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={person.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover grayscale" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={person.avatarUrl} alt="" className={`${fade} h-full w-full object-cover`} style={{ opacity: on ? 1 : 0 }} />
        </>
      ) : (
        <>
          <span className={fade} style={{ background: FALLBACK_COLORS[index % 2], opacity: on ? 1 : 0 }} />
          <span className="relative">{initial}</span>
        </>
      )}
    </span>
  );
}

/** 선택 링: 사진 바깥 흰 틈 2px + 보라 링 2px. 사진 뒤에 깔고 투명도로 켠다. 점선은 이번 달 미업로드 */
function Ringed({ on, missing, children }: { on: boolean; missing?: boolean; children: React.ReactNode }) {
  return (
    <span className="relative block rounded-full">
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-1 rounded-full transition-opacity duration-200 ease-out"
        style={{ boxShadow: 'inset 0 0 0 2px #A855F7, inset 0 0 0 4px #fff', opacity: on ? 1 : 0 }}
      />
      {missing && !on && (
        <span aria-hidden className="pointer-events-none absolute -inset-[3px] rounded-full border-[1.5px] border-dashed border-gray-400" />
      )}
      <span className="relative block">{children}</span>
    </span>
  );
}

export function ProfileFilter({
  people,
  value,
  onChange,
}: {
  people: FilterPerson[];
  value: string; // 'both' 또는 사람 id
  onChange: (next: string) => void;
}) {
  if (people.length < 2) return null;

  const pick = (id: string) => onChange(id === value && id !== 'both' ? 'both' : id);

  const item = (key: string, label: string, face: React.ReactNode, missing = false) => {
    const on = value === key;
    return (
      <button
        key={key}
        type="button"
        onClick={() => pick(key)}
        aria-pressed={on}
        aria-label={missing ? `${label} (이번 달 캡처 없음)` : label}
        className="group flex w-16 flex-col items-center gap-1 border-0 bg-transparent p-0 outline-none [-webkit-tap-highlight-color:transparent]"
      >
        {/* p-1: 링(사진 밖 4px)이 크기 애니메이션 중에도 이 층 안에 들어오게 */}
        <span
          className={`relative flex h-14 items-center justify-center p-1 transition-[scale,opacity] duration-[250ms] ease-[cubic-bezier(.34,1.56,.64,1)] [will-change:scale,opacity] group-active:scale-[.85] ${
            on ? 'scale-100 opacity-100' : missing ? 'scale-90 opacity-35' : 'scale-90 opacity-60'
          }`}
        >
          {face}
        </span>
        <span className={`text-xs ${on ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>{label}</span>
      </button>
    );
  };

  const [a, b] = people;
  const both = value === 'both';
  return (
    <div className="flex justify-center gap-2 pb-1 pt-1" role="group" aria-label="누구 기준으로 볼지">
      {item(
        'both',
        '둘이서',
        <span className="relative block h-12 w-[60px]">
          <span className="absolute left-0 top-[7px]">
            <Ringed on={both}>
              <Face person={a} index={0} size={34} on={both} />
            </Ringed>
          </span>
          <span className="absolute right-0 top-[7px]">
            <Ringed on={both}>
              <Face person={b} index={1} size={34} on={both} />
            </Ringed>
          </span>
        </span>,
      )}
      {people.map((p, i) =>
        item(
          p.id,
          p.name,
          <Ringed on={value === p.id} missing={p.missing}>
            <Face person={p} index={i} size={48} on={value === p.id} />
          </Ringed>,
          p.missing,
        ),
      )}
    </div>
  );
}
