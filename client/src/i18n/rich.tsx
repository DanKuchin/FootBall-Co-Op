import { Fragment, type ReactNode } from 'react';

/**
 * A sentence from the dictionary with marked-up pieces dropped into it:
 * `rich('Funds {amount}', { amount: <b>£3.9m</b> })`. The translator decides
 * where in the sentence each `{placeholder}` goes; the screen decides how the
 * piece looks.
 */
export function rich(template: string, pieces: Record<string, ReactNode>): ReactNode {
  return template.split(/\{(\w+)\}/g).map((part, i) => (i % 2 ? <Fragment key={i}>{pieces[part]}</Fragment> : part));
}
