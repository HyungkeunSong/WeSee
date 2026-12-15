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

function Face({ person, index, size }: { person: FilterPerson; index: number; size: number }) {
  const initial = person.name.trim().slice(0, 1) || '?';
  return (
    <span
      className="flex items-center justify-center overflow-hidden rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: FALLBACK_COLORS[index % 2], fontSize: size * 0.38 }}
    >
      {person.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={person.avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}

// 선택 링: 사진에 딱 붙는 흰 틈 2px + 보라 링 2px
const RING = '0 0 0 2px #fff, 0 0 0 4px #A855F7';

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
        aria-label={missing ? `${label} (이번 달 미업로드)` : label}
        className="group flex w-16 flex-col items-center gap-1.5 border-0 bg-transparent p-0 outline-none [-webkit-tap-highlight-color:transparent]"
      >
        <span
          className={`relative flex h-12 items-center justify-center rounded-full transition-[transform,filter,opacity,box-shadow] duration-[250ms] ease-[cubic-bezier(.34,1.56,.64,1)] group-active:scale-[.85] ${
            on ? 'scale-100' : 'scale-90 opacity-50 grayscale'
          } ${missing && !on ? 'opacity-35' : ''}`}
        >
          {face}
        </span>
        <span className={`text-xs ${on ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>{label}</span>
      </button>
    );
  };

  const ringStyle = (on: boolean, missing?: boolean) => ({
    boxShadow: on ? RING : undefined,
    outline: missing && !on ? '1.5px dashed #9CA3AF' : undefined,
    outlineOffset: 2,
  });

  const [a, b] = people;
  return (
    <div className="flex justify-center gap-2 pb-1 pt-1" role="group" aria-label="누구 기준으로 볼지">
      {item(
        'both',
        '둘이서',
        <span className="relative block h-12 w-[60px]">
          <span className="absolute left-0 top-[7px] rounded-full" style={ringStyle(value === 'both')}>
            <Face person={a} index={0} size={34} />
          </span>
          <span className="absolute right-0 top-[7px] rounded-full" style={ringStyle(value === 'both')}>
            <Face person={b} index={1} size={34} />
          </span>
        </span>,
      )}
      {people.map((p, i) =>
        item(
          p.id,
          p.name,
          <span className="rounded-full" style={ringStyle(value === p.id, p.missing)}>
            <Face person={p} index={i} size={48} />
          </span>,
          p.missing,
        ),
      )}
    </div>
  );
}
