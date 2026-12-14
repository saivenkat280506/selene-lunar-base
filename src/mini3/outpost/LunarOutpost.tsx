import { useMemo } from 'react';
import { PALETTE } from '../core/palette';
import { CableRun, Crate, FootprintField, SampleMarker, WarningLight } from '../props/props';
import { Airlock, Corridor, Habitat, Laboratory } from './structures';
import {
  CommsDish,
  EnvMast,
  ParkingPad,
  PowerUnit,
  SampleStation,
  SolarArray,
  WorkPad,
} from './equipment';
import { CompactedPath, RegolithBerm, TrackMarks } from './ground';
import { OUTPOST_LAYOUT } from './outpostLayout';
import type { LunarOutpostProps } from './outpostTypes';

/**
 * Local key/fill rig, used only when the host asks for `lights="self"`.
 * Mini1 owns the real lunar lighting, so this is off by default.
 */
function LocalLighting({ shadows, shadowSize = 2048 }: { shadows: boolean; shadowSize?: number }) {
  return (
    <>
      <ambientLight intensity={0.20} />
      <hemisphereLight args={['#cfd6e0', '#4a463d', 0.48]} />
      <directionalLight
        position={[16, 20, -10]}
        intensity={1.55}
        color="#fff5e6"
        castShadow={shadows}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0008}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-12, 7, 14]} intensity={0.32} color="#6d8cb8" />
      {/* regolith bounce - the ground on the Moon reflects a lot of light back up */}
      <directionalLight position={[-4, -9, 6]} intensity={0.26} color="#b6ae9c" />
    </>
  );
}

/**
 * SELENE first-light lunar base.
 *
 * A pressurised habitat with attached science labs, an airlock, connecting
 * corridors, an external work deck, a deployed solar field, a comms dish, an
 * environmental mast, a power and storage unit, a sample station and a
 * marked vehicle bay - plus the cables, crates, beacons, markers and tracks
 * that make it read as inhabited rather than modelled.
 *
 * The base is authored around the origin with the regolith at Y = 0.
 */
export function LunarOutpost({
  position = [0, 0, 0],
  rotation = 0,
  scale = 1,
  active = false,
  showProps = true,
  showGround = true,
  quality = 'high',
  shadowMapSize = 2048,
  lights = 'inherit',
  onInteract,
}: LunarOutpostProps) {
  const L = OUTPOST_LAYOUT;
  const shadows = quality !== 'low';

  const crates = useMemo(
    () => [
      { position: [5.5, 0, -5.0] as [number, number, number], rotation: 0.3, variant: 'cargo' as const, tag: 'C-14', caption: 'CONSUMABLES' },
      { position: [6.2, 0, -5.75] as [number, number, number], rotation: -0.5, variant: 'case' as const, tag: 'C-15', caption: 'SENSOR SPARES' },
      { position: [5.1, 0, -5.9] as [number, number, number], rotation: 0.9, variant: 'canister' as const, tag: 'G-02', caption: 'GAS / He' },
      { position: [-3.9, 0, 4.85] as [number, number, number], rotation: 0.2, variant: 'cargo' as const, tag: 'C-16', caption: 'EVA STORES' },
      { position: [-4.0, 0, 5.75] as [number, number, number], rotation: -0.35, variant: 'canister' as const, tag: 'G-03', caption: 'WATER' },
      { position: [-6.9, 0, 5.9] as [number, number, number], rotation: 0.55, variant: 'case' as const, tag: 'C-17', caption: 'CORE TOOLS' },
      { position: [3.6, 0, 8.6] as [number, number, number], rotation: -0.2, variant: 'case' as const, tag: 'C-18', caption: 'CHARGE KIT' },
    ],
    [],
  );

  const markers = useMemo(
    () => [
      { position: [-6.1, 0, 8.5] as [number, number, number], id: 'S-11', caption: 'TRANSECT' },
      { position: [-5.2, 0, 8.9] as [number, number, number], id: 'S-12', caption: 'TRANSECT' },
      { position: [-4.3, 0, 9.15] as [number, number, number], id: 'S-13', caption: 'TRANSECT' },
      { position: [-3.4, 0, 9.25] as [number, number, number], id: 'S-14', caption: 'TRANSECT' },
      { position: [-2.5, 0, 9.2] as [number, number, number], id: 'S-15', caption: 'TRANSECT' },
    ],
    [],
  );

  const footprints = useMemo(() => {
    const path: [number, number, number][] = [
      [-3.45, 0.47, 5.35],
      [-3.75, 0.2, 5.5],
      [-4.15, 0, 5.75],
      [-4.35, 0, 6.9],
      [-4.1, 0, 8.1],
      [-3.3, 0, 8.9],
      [-1.8, 0, 9.25],
      [0.2, 0, 9.4],
      [2.2, 0, 9.35],
      [4.0, 0, 9.1],
      [5.6, 0, 8.7],
      [6.7, 0, 8.0],
      [7.05, 0, 7.2],
    ];
    const out: [number, number, number][] = [];
    const rots: number[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i];
      const b = path[i + 1];
      const dx = b[0] - a[0];
      const dz = b[2] - a[2];
      const len = Math.hypot(dx, dz);
      const steps = Math.max(1, Math.round(len / 0.45));
      for (let s = 0; s < steps; s++) {
        const t = s / steps;
        const side = s % 2 === 0 ? 0.13 : -0.13;
        const nx = -(dz / (len || 1)) * side;
        const nz = (dx / (len || 1)) * side;
        out.push([a[0] + dx * t + nx, a[1] + (b[1] - a[1]) * t, a[2] + dz * t + nz]);
        rots.push(Math.atan2(dx, dz));
      }
    }
    return { prints: out, rotations: rots };
  }, []);

  const tracks = useMemo(
    () =>
      [
        [7.2, 0, 6.4],
        [6.9, 0, 8.1],
        [5.6, 0, 9.15],
        [3.4, 0, 9.4],
        [0.6, 0, 9.45],
        [-2.2, 0, 9.25],
        [-3.6, 0, 8.7],
      ] as [number, number, number][],
    [],
  );

  const cables = useMemo(
    () => ([
      // solar field trunk line to the power unit, routed south of the base
      [
        [-11.2, 0.34, -1.0],
        [-10.4, 0.26, -4.2],
        [-9.0, 0.26, -7.0],
        [-5.2, 0.26, -8.7],
        [-1.6, 0.26, -9.0],
        [3.0, 0.26, -8.6],
        [6.2, 0.35, -6.4],
        [7.3, 0.6, -4.6],
      ],
      // power unit to the habitat east flank
      [
        [6.2, 0.6, -3.4],
        [4.6, 0.28, -2.6],
        [1.6, 0.28, -2.4],
        [0.2, 0.5, -2.2],
      ],
      // power unit to the environmental mast
      [
        [6.2, 0.6, -3.9],
        [5.0, 0.26, -5.0],
        [3.6, 0.3, -6.1],
        [3.3, 0.7, -6.5],
      ],
      // power unit to the comms dish, north of the work deck
      [
        [7.4, 0.6, -2.7],
        [8.8, 0.26, 0.5],
        [9.7, 0.26, 3.2],
        [8.4, 0.26, 6.2],
        [6.0, 0.26, 9.3],
        [1.0, 0.26, 9.6],
        [-4.0, 0.26, 9.2],
        [-6.8, 0.4, 8.2],
        [-7.3, 0.7, 7.8],
      ],
      // charge post to the vehicle bay
      [
        [3.3, 1.25, 6.4],
        [3.7, 0.6, 6.4],
        [4.2, 0.16, 6.4],
      ],
    ] as Array<Array<[number, number, number]>>),
    [],
  );

  return (
    <group position={position} rotation={[0, rotation, 0]} scale={scale}>
      {lights === 'self' && <LocalLighting shadows={shadows} shadowSize={shadowMapSize} />}

      {/* ---------------- pressurised volumes ---------------- */}
      <Habitat
        position={L.habitat.position}
        radius={L.habitat.radius}
        length={L.habitat.length}
        name={L.habitat.name}
        onInteract={onInteract}
      />
      <Airlock
        position={L.airlock.position}
        radius={L.airlock.radius}
        length={L.airlock.length}
        name={L.airlock.name}
        onInteract={onInteract}
      />
      <Corridor
        position={L.corridorGeo.position}
        radius={L.corridorGeo.radius}
        length={L.corridorGeo.length}
        axis="x"
        onInteract={onInteract}
      />
      <Laboratory
        position={L.labGeo.position}
        radius={L.labGeo.radius}
        length={L.labGeo.length}
        axis="x"
        name={L.labGeo.name}
        domain={L.labGeo.domain}
        onInteract={onInteract}
      />
      <Corridor
        position={L.corridorBio.position}
        radius={L.corridorBio.radius}
        length={L.corridorBio.length}
        axis="z"
        onInteract={onInteract}
      />
      <Laboratory
        position={L.labBio.position}
        radius={L.labBio.radius}
        length={L.labBio.length}
        axis="z"
        name={L.labBio.name}
        domain={L.labBio.domain}
        onInteract={onInteract}
      />

      {/* ---------------- surface works ---------------- */}
      <RegolithBerm position={L.berm.position} size={L.berm.size} height={L.berm.height} />
      <WorkPad position={L.workPad.position} size={L.workPad.size} onInteract={onInteract} />
      <SampleStation position={L.sampleStation.position} onInteract={onInteract} />
      <ParkingPad position={L.parking.position} size={L.parking.size} onInteract={onInteract} />
      <SolarArray position={L.solar.position} onInteract={onInteract} />
      <CommsDish position={L.dish.position} onInteract={onInteract} />
      <EnvMast position={L.envMast.position} onInteract={onInteract} />
      <PowerUnit position={L.power.position} rotation={L.power.rotation} onInteract={onInteract} />

      {/* ---------------- ground works ---------------- */}
      {showGround && (
        <group>
          <CompactedPath position={[-1.0, 0.014, 3.2]} size={[7.4, 1.5]} />
          <CompactedPath position={[2.0, 0.014, 5.4]} size={[1.5, 3.6]} />
          <CompactedPath position={[5.4, 0.014, 7.4]} size={[2.2, 1.5]} />
          <TrackMarks points={tracks} trackOffset={0.95} spacing={0.8} />
          <FootprintField prints={footprints.prints} rotations={footprints.rotations} size={0.32} opacity={0.5} />
        </group>
      )}

      {/* ---------------- services ---------------- */}
      {showProps && (
        <group>
          {cables.map((pts, i) => (
            <CableRun key={i} points={pts} radius={0.04} />
          ))}

          {crates.map((c) => (
            <Crate
              key={c.tag}
              position={c.position}
              rotation={c.rotation}
              variant={c.variant}
              tag={c.tag}
              caption={c.caption}
              onInteract={onInteract}
            />
          ))}

          {markers.map((m) => (
            <SampleMarker key={m.id} position={m.position} id={m.id} caption={m.caption} />
          ))}

          <WarningLight position={[-3.4, 0.32, 5.35]} color={PALETTE.amber} pulse={active} radius={0.06} />
          <WarningLight position={[3.65, 0.5, 4.15]} color={PALETTE.amber} pulse={active} radius={0.06} />
          <WarningLight position={[0.95, 0.35, 2.6]} color={PALETTE.amber} pulse={active} radius={0.055} post />
          <WarningLight position={[-11.0, 0.3, 2.2]} color={PALETTE.amber} pulse={false} radius={0.055} post />
        </group>
      )}
    </group>
  );
}
