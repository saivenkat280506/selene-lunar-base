/**
 * SELENE — First Light · Resource strip (mini 4)
 * ---------------------------------------------------------------------------
 * Four hairline meters in the top-right corner: oxygen, power, comms and the
 * rover. A rover entry only appears once the rover module has reported in, so
 * the HUD never shows a field it has no data for.
 */

import { Meter } from './components/Meter';
import type { MissionState } from '../mission/types';

export interface ResourceStripProps {
  lifeSupport: MissionState['lifeSupport'];
  power: MissionState['power'];
  comms: MissionState['comms'];
  rover: MissionState['rover'];
}

function tone(fraction: number, cautionAt = 0.35, criticalAt = 0.15) {
  if (fraction <= criticalAt) return 'critical' as const;
  if (fraction <= cautionAt) return 'caution' as const;
  return 'nominal' as const;
}

export function ResourceStrip({ lifeSupport, power, comms, rover }: ResourceStripProps) {
  return (
    <div className="strip" aria-label="Resource status">
      <Meter
        label="O₂"
        value={lifeSupport.o2Pct / 100}
        display={`${lifeSupport.o2Pct.toFixed(0)}%`}
        tone={tone(lifeSupport.o2Pct / 100, 0.4, 0.2)}
        title="Oxygen remaining"
      />
      <Meter
        label="PWR"
        value={power.batteryPct / 100}
        display={`${power.batteryPct.toFixed(0)}%`}
        tone={tone(power.batteryPct / 100, 0.35, 0.15)}
        title="Battery state of charge"
      />
      <Meter
        label="COM"
        value={comms.signalPct / 100}
        display={`${comms.signalPct.toFixed(0)}%`}
        tone={tone(comms.signalPct / 100, 0.3, 0.12)}
        title="Earth link signal"
      />
      {rover ? (
        <Meter
          label="RVR"
          value={rover.batteryPct / 100}
          display={`${rover.batteryPct.toFixed(0)}%`}
          tone={tone(rover.batteryPct / 100, 0.3, 0.12)}
          title="Rover battery"
        />
      ) : null}
    </div>
  );
}
