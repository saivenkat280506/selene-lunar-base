/**
 * SELENE — First Light · Panel metadata (mini 4)
 * ---------------------------------------------------------------------------
 * The tab rail is generated from this table so the rail, the panels and the
 * keyboard shortcuts can never drift apart.
 */

import type { ComponentType, SVGProps } from 'react';
import {
  IconConstruction,
  IconLifeSupport,
  IconObjectives,
  IconSample,
} from '../icons';
import type { ToggleablePanelId } from '../../mission/types';

export interface PanelMeta {
  /** Panel id, also used in DOM ids and event payloads. */
  id: ToggleablePanelId;
  /** Rail label. */
  label: string;
  /** Longer name used as the panel heading. */
  title: string;
  /** One line explaining what the panel shows. */
  blurb: string;
  /** Single-key shortcut, uppercase. */
  key: string;
  /** Rail icon. */
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const PANEL_META: readonly PanelMeta[] = [
  {
    id: 'samples',
    label: 'Samples',
    title: 'Sample analysis',
    blurb: 'Regolith samples, instrument results and custody.',
    key: '1',
    icon: IconSample,
  },
  {
    id: 'life_support',
    label: 'Systems',
    title: 'Life support and power',
    blurb: 'Consumables, atmosphere and the power bus.',
    key: '2',
    icon: IconLifeSupport,
  },
  {
    id: 'objectives',
    label: 'Objectives',
    title: 'Mission objectives',
    blurb: 'The mission plan and what is still open.',
    key: '3',
    icon: IconObjectives,
  },
  {
    id: 'construction',
    label: 'Base',
    title: 'Base construction',
    blurb: 'Outpost work packages and their progress.',
    key: '4',
    icon: IconConstruction,
  },
] as const;

/** Titles for every panel, including the host-driven systems log. */
export const PANEL_TITLES: Record<string, string> = {
  ...Object.fromEntries(PANEL_META.map((m) => [m.id, m.title])),
  log: 'Systems log',
};
