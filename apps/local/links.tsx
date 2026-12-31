import type { AnchorHTMLAttributes } from 'react';
export function usePathname() {
  return location.pathname;
}
export default function Link({
  scroll: ignored,
  ...a
}: AnchorHTMLAttributes<HTMLAnchorElement> & { scroll?: boolean }) {
  return <a {...a} />;
}
