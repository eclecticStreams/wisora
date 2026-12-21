/** Current time in ms. A named function so intent is clear and tests can stub it; used from event handlers and derived values. */
export const nowMs = (): number => Date.now();
