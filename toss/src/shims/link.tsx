/** next/link 대체: react-router Link로 감싼다 */
import { forwardRef, type AnchorHTMLAttributes, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';

type Href = string | { pathname?: string; query?: Record<string, string> };
type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
  href: Href;
  replace?: boolean;
  prefetch?: boolean;
  scroll?: boolean;
  children?: ReactNode;
};

function toPath(href: Href) {
  if (typeof href === 'string') return href;
  const qs = href.query ? `?${new URLSearchParams(href.query)}` : '';
  return `${href.pathname ?? ''}${qs}`;
}

const Link = forwardRef<HTMLAnchorElement, Props>(function Link(
  { href, replace, prefetch: _prefetch, scroll: _scroll, ...rest },
  ref
) {
  return <RouterLink ref={ref} to={toPath(href)} replace={replace} {...rest} />;
});

export default Link;
