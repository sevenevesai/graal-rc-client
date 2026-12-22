/** Thrown inside `attempt` when the user dismisses a dialog; the renderer matches on "Cancelled". */
export class Cancelled extends Error {
  override toString(): string {
    return 'Cancelled';
  }
}
