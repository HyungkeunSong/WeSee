/** next/navigation 대체: react-router 훅으로 구현 */
import { useMemo } from 'react';
import {
  useLocation,
  useNavigate,
  useParams as useRouterParams,
  useSearchParams as useRouterSearchParams,
} from 'react-router-dom';

export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (href: string) => navigate(href),
      replace: (href: string) => navigate(href, { replace: true }),
      back: () => navigate(-1),
      forward: () => navigate(1),
      refresh: () => {},
      prefetch: () => {},
    }),
    [navigate]
  );
}

export function usePathname() {
  return useLocation().pathname;
}

export function useSearchParams() {
  return useRouterSearchParams()[0];
}

export function useParams<T extends Record<string, string> = Record<string, string>>() {
  return useRouterParams() as T;
}

export function redirect(path: string): never {
  window.location.replace(path);
  throw new Error(`redirect: ${path}`);
}

export function notFound(): never {
  throw new Error('not found');
}
