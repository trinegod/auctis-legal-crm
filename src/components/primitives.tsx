import {
  ArrowUpRight,
  CircleHelp,
  CircleDot,
  CircleCheck,
  TriangleAlert,
  GitBranch,
} from 'lucide-react';
import type { ReactNode } from 'react';
export type Tone = 'neutral' | 'blue' | 'amber' | 'coral' | 'green';
export function Badge({
  children,
  tone = 'neutral',
  dot = true,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
}) {
  return (
    <span className={`badge tone-${tone}`}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}
export function StatusIcon({ tone = 'amber', size = 18 }: { tone?: Tone; size?: number }) {
  const Icon =
    tone === 'coral'
      ? TriangleAlert
      : tone === 'green'
        ? CircleCheck
        : tone === 'blue'
          ? GitBranch
          : tone === 'neutral'
            ? CircleDot
            : CircleHelp;
  return <Icon size={size} aria-hidden="true" />;
}
export function SectionTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}
export function EmptySource() {
  return (
    <div className="empty-source">
      <CircleHelp size={19} aria-hidden="true" />
      <div>
        <strong>No verified source passage attached</strong>
        <p>This is an illustrative reference. No judicial text or pinpoint is supplied.</p>
      </div>
    </div>
  );
}
export function LinkArrow() {
  return <ArrowUpRight size={16} aria-hidden="true" />;
}
