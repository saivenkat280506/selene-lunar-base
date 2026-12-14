/**
 * SELENE — First Light · Panel stack (mini 4)
 * ---------------------------------------------------------------------------
 * A tab rail on the right edge (bottom sheet on small screens) that opens
 * one panel at a time. The rail is a real ARIA tab list: arrow keys move
 * between tabs, Escape closes the viewport and returns focus to the rail.
 */

import { useCallback, useRef } from 'react';

import { useMissionSelector, useMissionStore } from '../mission/MissionProvider';
import { PANEL_META, type PanelMeta } from './panels/panelMeta';
import { IconClose, IconLog } from './icons';
import { useMediaQuery } from './hooks/useMediaQuery';
import { SampleAnalysisPanel } from './panels/SampleAnalysisPanel';
import { LifeSupportPanel } from './panels/LifeSupportPanel';
import { ObjectivesPanel } from './panels/ObjectivesPanel';
import { ConstructionPanel } from './panels/ConstructionPanel';
import { SystemsLogPanel } from './panels/SystemsLogPanel';

const LOG_META: PanelMeta = {
  id: 'log' as PanelMeta['id'],
  label: 'Log',
  title: 'Systems log',
  blurb: 'Everything the modules have reported.',
  key: '',
  icon: IconLog,
};

export function PanelStack() {
  const store = useMissionStore();
  const openPanels = useMissionSelector((s) => s.openPanels);
  const logCount = useMissionSelector((s) => s.log.length);
  const sampleCount = useMissionSelector((s) => s.samples.length);
  const compact = useMediaQuery('(max-width: 899px)');

  const activeId = openPanels[0] ?? null;
  const railRef = useRef<HTMLDivElement>(null);

  const tabs = useCallback(() => {
    const list = [...PANEL_META];
    if (logCount > 0) list.push(LOG_META);
    return list;
  }, [logCount]);

  const badgeFor = (id: string): number | null => {
    if (id === 'samples') return sampleCount || null;
    if (id === 'log') return logCount || null;
    return null;
  };

  const focusTab = (index: number) => {
    const list = tabs();
    const wrapped = (index + list.length) % list.length;
    const button = railRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[
      wrapped
    ];
    button?.focus();
  };

  const onTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    const list = tabs();
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        event.preventDefault();
        focusTab(index + 1);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        event.preventDefault();
        focusTab(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusTab(0);
        break;
      case 'End':
        event.preventDefault();
        focusTab(list.length - 1);
        break;
      default:
        break;
    }
  };

  const list = tabs();

  return (
    <div className="panels" data-compact={compact ? 'true' : 'false'}>
      <div
        className="panels__rail"
        role="tablist"
        aria-label="Mission panels"
        aria-orientation={compact ? 'horizontal' : 'vertical'}
        ref={railRef}
      >
        {list.map((tab, index) => {
          const selected = tab.id === activeId;
          const badge = badgeFor(tab.id);
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`hud-tab-${tab.id}`}
              aria-controls={`hud-panel-${tab.id}`}
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              className="railtab"
              data-active={selected}
              onClick={() => store.togglePanel(tab.id as never, undefined)}
              onKeyDown={(event) => onTabKeyDown(event, index)}
              title={tab.title}
            >
              <span className="railtab__icon">
                <Icon width={16} height={16} />
              </span>
              <span className="railtab__label">{tab.label}</span>
              {badge ? <span className="railtab__badge">{badge}</span> : null}
            </button>
          );
        })}
      </div>

      {activeId ? (
        <div
          className="panels__viewport"
          role="tabpanel"
          id={`hud-panel-${activeId}`}
          aria-labelledby={`hud-tab-${activeId}`}
          tabIndex={-1}
        >
          <div className="panels__head">
            <div className="panels__headings">
              <h2 className="panels__title">
                {activeId === 'log' ? LOG_META.title : PANEL_META.find((m) => m.id === activeId)?.title}
              </h2>
              <p className="panels__blurb">
                {activeId === 'log'
                  ? LOG_META.blurb
                  : PANEL_META.find((m) => m.id === activeId)?.blurb}
              </p>
            </div>
            <button
              type="button"
              className="panels__close"
              onClick={() => {
                store.togglePanel(activeId as never, false);
                railRef.current
                  ?.querySelector<HTMLButtonElement>(`#hud-tab-${activeId}`)
                  ?.focus();
              }}
              aria-label="Close panel"
            >
              <IconClose width={14} height={14} />
            </button>
          </div>
          <div className="panels__content">
            {activeId === 'samples' ? <SampleAnalysisPanel /> : null}
            {activeId === 'life_support' ? <LifeSupportPanel /> : null}
            {activeId === 'objectives' ? <ObjectivesPanel /> : null}
            {activeId === 'construction' ? <ConstructionPanel /> : null}
            {activeId === 'log' ? <SystemsLogPanel /> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
