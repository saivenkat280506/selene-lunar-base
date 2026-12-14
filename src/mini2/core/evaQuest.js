import * as THREE from 'three';
import { makeSiteProfile, analyseProfile } from './sites.js';
import { SELENE_EVENTS, missionBus } from './events.js';

/**
 * The surface science loop.
 *
 *   discover site -> approach -> kneel -> deploy sampler -> seal core
 *   -> carry to the analysis station -> laboratory readout
 *
 * The quest owns the mission logic and talks to the character through the
 * controller's clip API, so animation and gameplay never fight each other.
 */
export class EVAQuest {
  constructor(options = {}) {
    const {
      sites = [],
      labStation = null,
      emit = null,
      discoverRadius = 6.0,
      sampleRadius = 2.0,
      deliveryRadius = 1.1,
      analysisDuration = 4.0,
    } = options;

    this.emit = emit || ((type, payload) => missionBus.emit(type, payload));
    this.discoverRadius = discoverRadius;
    this.sampleRadius = sampleRadius;
    this.deliveryRadius = deliveryRadius;
    this.analysisDuration = analysisDuration;

    this.lab = labStation
      ? {
          position: new THREE.Vector3(...(labStation.position || [0, 0, 0])),
          radius: labStation.radius ?? 2.4,
          label: labStation.label || 'ANALYSIS STATION',
        }
      : null;

    this.sites = sites.map((site, index) => {
      const profile = site.profile || makeSiteProfile(site.id || 'SITE-' + (index + 1));
      return {
        id: site.id || profile.id,
        label: site.label || profile.label,
        hint: site.hint || profile.hint,
        profile,
        position: new THREE.Vector3(...(site.position || [0, 0, 0])),
        state: site.discovered ? 'marked' : 'hidden',
        pulse: 0,
        sampled: false,
      };
    });

    this.canisters = [];
    this.carrying = null;
    this.analysis = null;
    this.prompt = null;
    this.canisterSeq = 0;
  }

  /** Nearest site that can be sampled. */
  nearestSite(position, radius) {
    let best = null;
    let bestDist = radius;
    for (const site of this.sites) {
      if (site.sampled) continue;
      const d = site.position.distanceTo(position);
      if (d < bestDist) {
        bestDist = d;
        best = site;
      }
    }
    return best;
  }

  distanceToLab(position) {
    if (!this.lab) return Infinity;
    return this.lab.position.distanceTo(position);
  }

  /**
   * @param {number} dt
   * @param {{controller:object, astronautId:string, active:boolean}} ctx
   */
  update(dt, ctx) {
    const { controller, astronautId, active } = ctx;
    if (!controller) return;

    const position = controller.position;

    for (const site of this.sites) {
      if (site.state === 'hidden' && site.position.distanceTo(position) < this.discoverRadius) {
        site.state = 'marked';
        site.pulse = 1;
        this.emit(SELENE_EVENTS.SITE_DISCOVERED, {
          siteId: site.id,
          label: site.label,
          hint: site.hint,
          position: site.position.toArray(),
          astronautId,
        });
      }
      if (site.pulse > 0) site.pulse = Math.max(0, site.pulse - dt * 0.55);
    }

    // laboratory progress
    if (this.analysis) {
      this.analysis.t += dt;
      if (this.analysis.t >= this.analysisDuration) {
        const done = this.analysis;
        this.analysis = null;
        const analysis = analyseProfile(done.profile);
        this.emit(SELENE_EVENTS.ANALYSIS_COMPLETE, {
          sampleId: done.sampleId,
          canisterId: done.canisterId,
          siteId: done.siteId,
          label: done.label,
          astronautId: done.astronautId,
          composition: done.profile.composition,
          ice: done.profile.ice,
          analysis,
          grade: analysis.grade,
          recommendation: analysis.recommendation,
          note: analysis.note,
          metrics: analysis.metrics,
        });
      }
    }

    // contextual prompt
    let prompt = null;
    if (active && !controller.clip) {
      if (this.carrying && this.lab && this.distanceToLab(position) < this.deliveryRadius) {
        prompt = { action: 'deliver', text: 'DELIVER CORE TO STATION', siteId: null };
      } else if (!this.carrying) {
        const site = this.nearestSite(position, this.sampleRadius);
        if (site) {
          prompt = { action: 'sample', text: 'SAMPLE REGOLITH', siteId: site.id };
        }
      }
    }
    const nextText = prompt ? prompt.text : null;
    const prevText = this.prompt ? this.prompt.text : null;
    if (nextText !== prevText) {
      this.prompt = prompt;
      this.emit(SELENE_EVENTS.PROMPT, {
        prompt: prompt ? prompt.text : null,
        action: prompt ? prompt.action : null,
        siteId: prompt ? prompt.siteId : null,
        astronautId,
      });
    }
  }

  /**
   * Handle a context action press.
   * @param {{controller:object, astronautId:string}} ctx
   */
  requestAction(ctx) {
    const { controller, astronautId } = ctx;
    if (!controller || controller.clip) return false;

    if (this.carrying && this.lab) {
      const position = controller.position;
      if (this.distanceToLab(position) > this.deliveryRadius) return false;
      const station = this.lab.position;
      const facing = Math.atan2(station.x - position.x, station.z - position.z);
      controller.playDelivery({
        station,
        facing,
        site: this.carrying.siteId,
        onDeliver: () => {
          const canister = this.carrying;
          this.carrying = null;
          controller.carrying = false;
          this.emit(SELENE_EVENTS.SAMPLE_DELIVERED, {
            canisterId: canister.id,
            siteId: canister.siteId,
            label: canister.label,
            astronautId,
          });
          this.analysis = {
            t: 0,
            duration: this.analysisDuration,
            canisterId: canister.id,
            sampleId: canister.id,
            siteId: canister.siteId,
            label: canister.label,
            profile: canister.profile,
            astronautId,
          };
          this.emit(SELENE_EVENTS.ANALYSIS_STARTED, {
            canisterId: canister.id,
            siteId: canister.siteId,
            astronautId,
          });
        },
        onDone: () => {
          controller.carrying = false;
        },
      });
      return true;
    }

    const site = this.nearestSite(controller.position, this.sampleRadius);
    if (!site) return false;

    const position = controller.position;
    const facing = Math.atan2(site.position.x - position.x, site.position.z - position.z);
    const toSite = new THREE.Vector3().subVectors(site.position, position).setY(0).normalize();
    const workSpot = site.position.clone().addScaledVector(toSite, -0.42);

    controller.playKneelSample({
      site: site.position,
      workSpot,
      facing,
      onToolDeployed: () => {
        this.emit(SELENE_EVENTS.TOOL_DEPLOYED, {
          siteId: site.id,
          label: site.label,
          astronautId,
          tool: 'core-sampler',
        });
      },
      onToolUsed: () => {
        this.emit(SELENE_EVENTS.TOOL_USED, {
          siteId: site.id,
          tool: 'core-sampler',
          astronautId,
        });
      },
      onSeal: () => {
        this.canisterSeq += 1;
        const canister = {
          id: 'CORE-' + String(this.canisterSeq).padStart(2, '0'),
          siteId: site.id,
          label: site.label,
          profile: site.profile,
          sealed: true,
        };
        this.canisters.push(canister);
        this.carrying = canister;
        controller.carrying = true;
        this.emit(SELENE_EVENTS.CANISTER_SEALED, {
          canisterId: canister.id,
          siteId: site.id,
          astronautId,
        });
      },
      onDone: () => {
        site.sampled = true;
        const canister = this.carrying;
        this.emit(SELENE_EVENTS.SAMPLE_COLLECTED, {
          astronautId,
          siteId: site.id,
          label: site.label,
          canisterId: canister ? canister.id : null,
          composition: site.profile.composition,
          ice: site.profile.ice,
          profile: site.profile,
        });
      },
    });

    this.emit(SELENE_EVENTS.SAMPLE_STARTED, { siteId: site.id, label: site.label, astronautId });
    return true;
  }

  /** Progress of the running laboratory analysis (0..1) or null. */
  get analysisProgress() {
    if (!this.analysis) return null;
    return Math.min(1, this.analysis.t / this.analysis.duration);
  }
}

export default EVAQuest;
