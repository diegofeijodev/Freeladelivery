'use client';

import clsx from 'clsx';
import { useEffect, useRef, type HTMLAttributes } from 'react';

/** Linha que rola de lado. A ponta esmaece só do lado em que há mais itens. */
export function ScrollRow({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = row.current;
    if (!element) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = element;
      element.style.setProperty('--fade-start', scrollLeft > 1 ? '12%' : '0%');
      element.style.setProperty('--fade-end', scrollLeft + clientWidth < scrollWidth - 1 ? '12%' : '0%');
    };
    const size = new ResizeObserver(update);
    size.observe(element);
    element.addEventListener('scroll', update, { passive: true });
    return () => {
      size.disconnect();
      element.removeEventListener('scroll', update);
    };
  }, []);
  return <div ref={row} className={clsx('fade-edges overflow-x-auto', className)} {...rest} />;
}
