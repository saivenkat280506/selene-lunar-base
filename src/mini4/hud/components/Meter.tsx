/**
 * SELENE — First Light · Meter (mini 4)
 * ---------------------------------------------------------------------------
 * The compact readout used across the HUD: a short label, a hairline bar and
 * a tabular value. One component so every meter in the build reads the same.
 */

export type MeterTone = 'nominal' | 'caution' | 'critical';

export interface MeterProps {
  /** Short uppercase label, e.g. "O2". */
  label: string;
  /** Fill fraction, 0-1. */
  value: number;
  /** Formatted value text, e.g. "97%" or "4.7 wt%". */
  display: string;
  /** Colour band. */
  tone?: MeterTone;
  /** Secondary text, e.g. a method or unit. */
  detail?: string;
  /** Accessible description of what the meter means. */
  title?: string;
}

/** Clamps a fraction into 0-1 and guards against NaN. */
export function clampFraction(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function Meter({
  label,
  value,
  display,
  tone = 'nominal',
  detail,
  title,
}: MeterProps) {
  const fraction = clampFraction(value);
  return (
    <div className="meter" data-tone={tone} title={title}>
      <div className="meter__head">
        <span className="meter__label">{label}</span>
        <span className="meter__value">{display}</span>
      </div>
      <div
        className="meter__track"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fraction * 100)}
        aria-label={title ?? label}
      >
        <div className="meter__fill" style={{ width: `${(fraction * 100).toFixed(1)}%` }} />
      </div>
      {detail ? <div className="meter__detail">{detail}</div> : null}
    </div>
  );
}
