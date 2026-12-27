// Runs to the end what the editor does a bit at a time, stopping at each yield, and gives its result.
export function whole<T>(steps: Generator<unknown, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}
