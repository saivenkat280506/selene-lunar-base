/**
 * SELENE — First Light · Life support and power panel (mini 4)
 * ---------------------------------------------------------------------------
 * Consumables and the power bus, reported by the habitat and rover modules.
 * Bands follow the mission rules of thumb rather than hard alarm limits:
 * amber marks a value worth watching, not an emergency.
 */

import { Meter } from '../components/Meter';
import { useMissionSelector } from '../../mission/MissionProvider';

export function LifeSupportPanel() {
  const ls = useMissionSelector((s) => s.lifeSupport);
  const power = useMissionSelector((s) => s.power);
  const comms = useMissionSelector((s) => s.comms);
  const day = useMissionSelector((s) => s.host.day);

  const co2Headroom = 1 - Math.min(1, Math.max(0, (ls.co2Ppm - 400) / 4600));
  const waterFraction = Math.min(1, ls.waterL / 420);
  const netKw = power.solarKw + power.generatorKw - power.loadKw;

  return (
    <div className="panel__body">
      <section className="panel__section" aria-label="Life support">
        <h3 className="panel__heading">Life support</h3>
        <div className="metergrid">
          <Meter
            label="Oxygen"
            value={ls.o2Pct / 100}
            display={`${ls.o2Pct.toFixed(0)}%`}
            tone={band(ls.o2Pct / 100, 0.4, 0.2)}
            title="Oxygen remaining"
          />
          <Meter
            label="CO₂"
            value={co2Headroom}
            display={`${ls.co2Ppm.toFixed(0)} ppm`}
            tone={band(co2Headroom, 0.35, 0.15)}
            detail="cabin concentration"
            title="Carbon dioxide concentration and headroom"
          />
          <Meter
            label="Water"
            value={waterFraction}
            display={`${ls.waterL.toFixed(0)} L`}
            tone={band(waterFraction, 0.35, 0.15)}
            title="Potable water remaining"
          />
          <Meter
            label="Margin"
            value={ls.consumablesMarginPct / 100}
            display={`${ls.consumablesMarginPct.toFixed(0)}%`}
            tone={band(ls.consumablesMarginPct / 100, 0.4, 0.2)}
            detail="for the planned stay"
            title="Consumables margin for the planned stay"
          />
        </div>

        <dl className="factlist">
          <div>
            <dt>Cabin</dt>
            <dd>
              {ls.cabinTempC.toFixed(1)} °C · {ls.cabinPressureKpa.toFixed(1)} kPa
            </dd>
          </div>
          <div>
            <dt>Earth link</dt>
            <dd>
              {comms.delayS.toFixed(2)} s one-way · {comms.signalPct.toFixed(0)}%
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{ls.status}</dd>
          </div>
          <div>
            <dt>Mission day</dt>
            <dd>Day {day}</dd>
          </div>
        </dl>
      </section>

      <section className="panel__section" aria-label="Power">
        <h3 className="panel__heading">Power</h3>
        <div className="metergrid">
          <Meter
            label="Battery"
            value={power.batteryPct / 100}
            display={`${power.batteryPct.toFixed(0)}%`}
            tone={band(power.batteryPct / 100, 0.35, 0.15)}
            detail={`${power.batteryKwh.toFixed(1)} kWh stored`}
            title="Battery state of charge"
          />
          <Meter
            label="Generation"
            value={generationFraction(power.solarKw + power.generatorKw)}
            display={`${(power.solarKw + power.generatorKw).toFixed(1)} kW`}
            tone="nominal"
            detail={`solar ${power.solarKw.toFixed(1)} · gen ${power.generatorKw.toFixed(1)}`}
            title="Total generation"
          />
          <Meter
            label="Load"
            value={generationFraction(power.loadKw)}
            display={`${power.loadKw.toFixed(1)} kW`}
            tone="nominal"
            detail="camp load"
            title="Current camp load"
          />
          <Meter
            label="Net"
            value={generationFraction(Math.max(0, netKw))}
            display={`${netKw >= 0 ? '+' : ''}${netKw.toFixed(1)} kW`}
            tone={band(generationFraction(Math.max(0, netKw)), 0.2, 0.08)}
            detail={netKw >= 0 ? 'surplus' : 'deficit'}
            title="Net power balance"
          />
        </div>

        <dl className="factlist">
          <div>
            <dt>Bus</dt>
            <dd>{power.status}</dd>
          </div>
          <div>
            <dt>Stored</dt>
            <dd>{power.batteryKwh.toFixed(1)} kWh</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function band(fraction: number, cautionAt: number, criticalAt: number) {
  if (fraction <= criticalAt) return 'critical' as const;
  if (fraction <= cautionAt) return 'caution' as const;
  return 'nominal' as const;
}

function generationFraction(kw: number): number {
  return Math.min(1, Math.max(0, kw / 8));
}
