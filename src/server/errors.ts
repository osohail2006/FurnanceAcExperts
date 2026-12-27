/**
 * An error whose message is safe and useful to show to the person using the form.
 * `fix` says how to put it right; without one the toast says nothing was changed and to correct it.
 */
export class UserError extends Error {
  constructor(message: string, readonly fix?: string) {
    super(message);
  }
}
