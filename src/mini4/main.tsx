/**
 * SELENE — First Light · Mini 4 development harness entry (mini 4)
 * ---------------------------------------------------------------------------
 * This entry exists so the HUD can be run and verified on its own. It is NOT
 * part of the integration surface: a host application imports from
 * src/mission/integration.ts instead.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './styles/tokens.css';
import './styles/hud.css';
import './dev/harness.css';

import { DevHost } from './dev/DevHost';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element.');

createRoot(container).render(
  <StrictMode>
    <DevHost />
  </StrictMode>,
);
