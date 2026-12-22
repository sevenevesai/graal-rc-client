const SSH_SHORTHAND = /^git@[\w.-]+:[\w./-]+$/;
const FULL_URL = /^(https?|ssh|git):\/\/[\w.-]+(:\d+)?\/[\w./-]+$/;
const BARE_URL = /^[\w.-]+\.\w{2,}\/[\w./-]+$/;

/** A remote URL git accepts, or null. `github.com/user/repo` gets the `https://` it lacks. */
export function normalizeGitUrl(input: string): string | null {
  const url = input.trim();
  if (SSH_SHORTHAND.test(url) || FULL_URL.test(url)) return url;
  return BARE_URL.test(url) ? `https://${url}` : null;
}
