// Timing of the charging effect, modelled on the behaviour of Status Trio for
// macOS: a highlight flows along the ring to the battery level, then the end
// point beats once. Pure, so it can be unit tested.
export const FRAME_MS = 50; // 20 fps is enough for an icon this small
export const CYCLE_MS = 1800;
export const BURST_MS = 600; // the quicker first pass after plugging in
export const BEAT_MS = 250;

/**
 * @param elapsed - milliseconds since charging started
 * @param burst - true if the charger was just plugged in
 * @returns {{head: number, beat: number|null}} head is the position of the
 *     highlight as a share of the filled arc; beat is the progress of the
 *     heartbeat, or null while the highlight is still travelling.
 */
export function chargingFrame(elapsed, burst = false) {
    let t = elapsed;
    let cycle = CYCLE_MS;
    if (burst) {
        if (elapsed < BURST_MS)
            cycle = BURST_MS;
        else
            t -= BURST_MS;
    }
    t %= cycle;
    const travel = cycle - BEAT_MS;
    if (t < travel)
        return {head: t / travel, beat: null};
    return {head: 1, beat: (t - travel) / BEAT_MS};
}
