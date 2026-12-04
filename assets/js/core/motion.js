/* A tiny critically-damped spring.
   Motion starts from the current on-screen value, can be cancelled and
   re-targeted mid-flight, and respects the user's reduced-motion setting. */

export function prefersReducedMotion() {
  return Boolean(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function spring({
  from,
  to,
  velocity = 0,
  response = 0.34,
  damping = 1,
  onUpdate,
  onComplete,
}) {
  if (prefersReducedMotion()) {
    onUpdate?.(to);
    onComplete?.();
    return { cancel() {}, getVelocity: () => 0, getValue: () => to };
  }

  let value = from;
  let speed = velocity;
  let frame = 0;
  let last = performance.now();
  let finished = false;

  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = 2 * damping * Math.sqrt(stiffness);

  onUpdate?.(from);

  const tick = (now) => {
    const delta = Math.min((now - last) / 1000, 0.064);
    last = now;

    const acceleration = -stiffness * (value - to) - friction * speed;
    speed += acceleration * delta;
    value += speed * delta;

    if (Math.abs(speed) < 0.5 && Math.abs(value - to) < 0.5) {
      finished = true;
      onUpdate?.(to);
      onComplete?.();
      return;
    }

    onUpdate?.(value);
    frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);

  return {
    cancel() {
      if (!finished) cancelAnimationFrame(frame);
    },
    getVelocity: () => speed,
    getValue: () => value,
  };
}
