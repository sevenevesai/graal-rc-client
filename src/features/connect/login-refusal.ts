/** Words the server uses when a login waits for the user to approve it by email. */
const APPROVAL_WORDS =
  /secure authentication|two-factor|\b(?:2fa|ips?|e?mail|approved?|approval|verification)\b/i;

/** Whether a disconnect message asks the user to approve this computer rather than report a fault. */
export function needsApproval(message: string): boolean {
  return APPROVAL_WORDS.test(message);
}
