/**
 * SELENE — First Light · Synthetic telemetry for the dev harness (mini 4)
 * ---------------------------------------------------------------------------
 * Stands in for minis 1-3 so the HUD can be exercised without the scene
 * modules. The numbers are plausible, not random noise, so the panels can be
 * judged against believable content.
 */

import type { EventBus } from '../mission/events';

export interface TelemetryDriver {
  stop(): void;
}

export function startTelemetry(bus: EventBus): TelemetryDriver {
  let tick = 0;
  let battery = 92;

  const id = window.setInterval(() => {
    tick += 1;
    battery = Math.max(34, battery - (tick % 5 === 0 ? 1.4 : 0.2));

    bus.emit('life_support:state', {
      o2Pct: 98.4 - tick * 0.05,
      co2Ppm: 340 + tick * 3.5,
      waterL: 418 - tick * 0.18,
      cabinTempC: 21.4 + Math.sin(tick / 6) * 0.4,
      cabinPressureKpa: 70.2 + Math.sin(tick / 9) * 0.15,
      consumablesMarginPct: 96 - tick * 0.06,
      status: tick > 40 ? 'nominal, 14-day margin' : 'nominal',
    });

    bus.emit('power:state', {
      batteryKwh: 18.2 - tick * 0.06,
      batteryPct: battery,
      solarKw: 5.4 + Math.sin(tick / 5) * 0.6,
      generatorKw: 0.8,
      loadKw: 1.9 + Math.sin(tick / 4) * 0.2,
      status: 'solar dominant',
    });

    bus.emit('comms:state', {
      signalPct: 92 + Math.sin(tick / 7) * 3,
      delayS: 1.28,
      status: 'nominal',
    });

    bus.emit('rover:state', {
      batteryPct: 88 - tick * 0.08,
      rangeKm: 1.42 + tick * 0.004,
      speedKmh: 4.2,
      mode: 'crewed',
      status: 'nominal',
    });

    if (tick % 9 === 0) {
      bus.emit('log', {
        level: 'info',
        message: 'Telemetry packet received from the surface link.',
        source: 'link',
      });
    }
  }, 1200);

  return {
    stop: () => window.clearInterval(id),
  };
}
