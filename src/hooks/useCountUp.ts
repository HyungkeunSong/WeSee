import { useEffect, useRef, useState } from 'react';

/**
 * 숫자가 바뀔 때 이전 값에서 새 값으로 굴러가듯 바뀐다 (ease-out, 기본 300ms).
 * 처음 값은 애니메이션 없이 바로 보여 준다. 움직임 줄이기 설정이면 바로 바꾼다.
 */
export function useCountUp(target: number, duration = 300): number {
  const [shown, setShown] = useState(target);
  const shownRef = useRef(target);

  useEffect(() => {
    const from = shownRef.current;
    if (from === target) return;
    if (prefersReducedMotion()) {
      shownRef.current = target;
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const v = from + (target - from) * (1 - Math.pow(1 - p, 3));
      shownRef.current = p < 1 ? v : target;
      setShown(shownRef.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return Math.round(prefersReducedMotion() ? target : shown);
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
