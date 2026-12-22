export class Credential {
  constructor(
    readonly username: string,
    readonly password: string,
  ) {}

  /** Keeps the password out of anything that formats a credential, such as a log line. */
  toString(): string {
    return this.username;
  }
}
