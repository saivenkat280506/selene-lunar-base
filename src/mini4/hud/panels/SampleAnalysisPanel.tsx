/**
 * SELENE — First Light · Sample analysis panel (mini 4)
 * ---------------------------------------------------------------------------
 * Presents the sample custody chain reported by the sampling and science
 * modules: what was collected, where, what the instruments read, and whether
 * the sample has been sealed. Mini 4 owns the presentation only.
 */

import { useEffect, useMemo, useState } from 'react';

import { useMissionSelector, useMissionStore } from '../../mission/MissionProvider';
import type { SampleRecord } from '../../mission/types';

export function SampleAnalysisPanel() {
  const store = useMissionStore();
  const samples = useMissionSelector((s) => s.samples);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const canSecure = Boolean(store.adapter.onSampleSecure);

  useEffect(() => {
    // Follow the newest sample unless the player has pinned one that still exists.
    if (!selectedId && samples.length) {
      setSelectedId(samples[samples.length - 1].id);
    }
  }, [samples, selectedId]);

  const selected = useMemo(
    () => samples.find((s) => s.id === selectedId) ?? samples[samples.length - 1],
    [samples, selectedId],
  );

  if (!samples.length) {
    return (
      <div className="panel__empty">
        <p className="panel__empty-lead">No samples logged yet.</p>
        <p className="panel__empty-note">
          Results appear here when a sampling task closes out and the instrument
          reports a reading.
        </p>
      </div>
    );
  }

  return (
    <div className="panel__body">
      <ul className="chiprow" aria-label="Collected samples">
        {samples.map((sample) => (
          <li key={sample.id}>
            <button
              type="button"
              className="chip"
              data-active={sample.id === selected?.id}
              onClick={() => setSelectedId(sample.id)}
              aria-pressed={sample.id === selected?.id}
            >
              <span className="chip__id">{sample.id}</span>
              <span className="chip__status" data-status={sample.status}>
                {statusLabel(sample)}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {selected ? <SampleDetail sample={selected} canSecure={canSecure} /> : null}
    </div>
  );
}

function statusLabel(sample: SampleRecord): string {
  switch (sample.status) {
    case 'secured':
      return 'sealed';
    case 'analysed':
      return 'analysed';
    case 'analysing':
      return 'in analysis';
    case 'rejected':
      return 'rejected';
    default:
      return 'collected';
  }
}

function SampleDetail({
  sample,
  canSecure,
}: {
  sample: SampleRecord;
  canSecure: boolean;
}) {
  const store = useMissionStore();
  const pending = sample.status !== 'secured';

  return (
    <div className="detail">
      <div className="detail__head">
        <div>
          <h3 className="detail__title">{sample.label}</h3>
          <p className="detail__sub">
            {sample.id} · {sample.site}
          </p>
        </div>
        <span className="detail__badge" data-status={sample.status}>
          {statusLabel(sample)}
        </span>
      </div>

      {sample.analytes.length ? (
        <table className="table">
          <caption className="sr-only">Instrument results for {sample.label}</caption>
          <thead>
            <tr>
              <th scope="col">Analyte</th>
              <th scope="col">Result</th>
              <th scope="col">Method</th>
              <th scope="col">Conf.</th>
            </tr>
          </thead>
          <tbody>
            {sample.analytes.map((analyte) => (
              <tr key={analyte.name}>
                <th scope="row">
                  {analyte.name}
                  {analyte.note ? <span className="table__note">{analyte.note}</span> : null}
                </th>
                <td className="table__value">
                  {formatValue(analyte.value)}
                  {analyte.unit ? <span className="table__unit">{analyte.unit}</span> : null}
                </td>
                <td className="table__method">{analyte.method}</td>
                <td className="table__conf">{analyte.confidence}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="detail__empty">No instrument results reported for this sample.</p>
      )}

      <dl className="factlist">
        <div>
          <dt>Collected at</dt>
          <dd>T+ {formatDuration(sample.collectedAtMet)}</dd>
        </div>
        <div>
          <dt>Storage</dt>
          <dd>{sample.storage ?? 'not sealed'}</dd>
        </div>
      </dl>

      {pending ? (
        <button
          type="button"
          className="button button--ghost"
          disabled={!canSecure}
          title={
            canSecure
              ? 'Ask the sampling module to seal and log this sample'
              : 'Needs the sampling module to seal samples'
          }
          onClick={() => store.markSampleSecured(sample.id)}
        >
          Log custody
        </button>
      ) : null}
    </div>
  );
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) >= 100) return value.toFixed(0);
  if (Math.abs(value) >= 1) return value.toFixed(1);
  return value.toFixed(2);
}

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}
