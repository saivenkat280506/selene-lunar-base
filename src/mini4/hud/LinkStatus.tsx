/**
 * SELENE — First Light · Module link status (mini 4)
 * ---------------------------------------------------------------------------
 * Three hairline pills showing which scene modules have reported in. It is
 * honest about missing modules rather than pretending they exist.
 */

import { TRACKED_MODULES, type ModuleId } from '../mission/types';

export interface LinkStatusProps {
  modules: readonly ModuleId[];
}

const SHORT: Record<string, string> = {
  cinematic: 'CIN',
  eva: 'EVA',
  rover: 'RVR',
};

export function LinkStatus({ modules }: LinkStatusProps) {
  return (
    <div className="links" aria-label="Module links">
      {TRACKED_MODULES.map((module) => {
        const online = modules.includes(module);
        return (
          <span
            className="links__pill"
            key={module}
            data-online={online}
            title={`${module} module: ${online ? 'reporting' : 'not connected'}`}
          >
            <span className="links__dot" aria-hidden="true" />
            {SHORT[module] ?? module}
          </span>
        );
      })}
    </div>
  );
}
