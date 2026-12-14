/**
 * Mission event bus + canonical event names.
 *
 * Mini 4 (HUD / state) and Mini 3 (rover / base) subscribe to these events to
 * drive their own presentation. Everything is emitted through a single bus so
 * the host never has to wire per-component callbacks by hand.
 *
 * Every payload is a plain JSON-serialisable object.
 */

export const SELENE_EVENTS = Object.freeze({
  /** Fired once when the crew begins EVA (the host can hide the rover / open the hatch). */
  EVA_START: 'selene:eva:start',
  /** Fired when EVA ends (host re-mounts the crew). */
  EVA_END: 'selene:eva:end',
  /** "Exit rover / begin EVA" request -> host should open the rover hatch and reveal the crew. */
  EXIT_ROVER: 'selene:eva:exit-rover',
  /** Active character changed. Payload: { astronautId, previousId, astronaut } */
  ASTRONAUT_ACTIVATED: 'selene:astronaut:activated',
  /** Character animation state changed. Payload: { astronautId, state, previous } */
  ASTRONAUT_STATE: 'selene:astronaut:state',
  /** A sample site was discovered (marked on the HUD map). Payload: { siteId, label, position, astronautId } */
  SITE_DISCOVERED: 'selene:site:discovered',
  /** The crew reached a site and the sampling sequence started. Payload: { siteId, astronautId } */
  SAMPLE_STARTED: 'selene:sample:started',
  /** A sealed core was collected and stowed. Payload: { astronautId, siteId, canisterId, composition, ice, profile } */
  SAMPLE_COLLECTED: 'selene:sample:collected',
  /** The core sampler was taken out of the stowage and driven into the ground. Payload: { siteId, astronautId } */
  TOOL_DEPLOYED: 'selene:tool:deployed',
  /** Tool actively used (sampler driving / canister capped). Payload: { siteId, tool, astronautId } */
  TOOL_USED: 'selene:tool:used',
  /** The regolith canister was sealed and stowed. Payload: { siteId, canisterId, astronautId } */
  CANISTER_SEALED: 'selene:canister:sealed',
  /** A sealed canister was handed to the analysis station. Payload: { siteId, canisterId, astronautId } */
  SAMPLE_DELIVERED: 'selene:sample:delivered',
  /** Laboratory analysis started on a delivered sample. Payload: { siteId, canisterId, astronautId } */
  ANALYSIS_STARTED: 'selene:analysis:started',
  /** Laboratory analysis finished. Payload: { siteId, canisterId, astronautId, analysis } */
  ANALYSIS_COMPLETE: 'selene:analysis:complete',
  /** A footstep landed (host may use it for dust puffs / audio). Payload: { astronautId, foot, position, speed } */
  FOOTSTEP: 'selene:footstep',
  /** Contextual action prompt changed. Payload: { prompt, action, astronautId, siteId, target } */
  PROMPT: 'selene:action:prompt',
  /** Generic mission log line. Payload: { text, level, astronautId } */
  LOG: 'selene:log',
});

/**
 * Tiny synchronous event bus.
 * @returns {{on:Function, off:Function, emit:Function, once:Function, clear:Function}}
 */
export function createMissionBus() {
  /** @type {Map<string, Set<Function>>} */
  const channels = new Map();

  function on(type, handler) {
    if (!channels.has(type)) channels.set(type, new Set());
    channels.get(type).add(handler);
    return () => off(type, handler);
  }

  function off(type, handler) {
    const set = channels.get(type);
    if (set) {
      set.delete(handler);
      if (set.size === 0) channels.delete(type);
    }
  }

  function once(type, handler) {
    const wrapped = (payload) => {
      off(type, wrapped);
      handler(payload);
    };
    return on(type, wrapped);
  }

  function emit(type, payload) {
    if (!type) return 0;
    const set = channels.get(type);
    if (!set) return 0;
    let count = 0;
    for (const handler of Array.from(set)) {
      count += 1;
      try {
        handler(payload, type);
      } catch (err) {
        // A broken host listener must never break the EVA simulation.
        console.error('[selene:mini2] event listener failed for', type, err);
      }
    }
    return count;
  }

  function clear() {
    channels.clear();
  }

  return { on, off, once, emit, clear };
}

/** Process-wide bus used by the module. Host code can subscribe from anywhere. */
export const missionBus = createMissionBus();

/**
 * Subscribe to every SELENE event.
 * @param {(payload:object, type:string)=>void} handler
 * @returns {() => void} unsubscribe
 */
export function subscribeMissionEvents(handler) {
  const unsubs = Object.values(SELENE_EVENTS).map((type) => missionBus.on(type, handler));
  return () => unsubs.forEach((fn) => fn());
}

/** Subscribe to one event type. */
export function onMissionEvent(type, handler) {
  return missionBus.on(type, handler);
}

/** Emit through the process-wide bus. */
export function emitMissionEvent(type, payload) {
  return missionBus.emit(type, payload);
}

export default missionBus;
