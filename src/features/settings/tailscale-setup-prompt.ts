/** Text a user can paste into an AI command-line tool to have it install and sign into Tailscale. */
export function tailscaleSetupPrompt(port: number): string {
  return [
    'Set up Tailscale on this machine so I can reach a local web server from my phone over my private tailnet.',
    '',
    '1. Detect my OS and install Tailscale if it is not already installed:',
    '   - Windows: winget install tailscale.tailscale  (or the MSI from https://tailscale.com/download)',
    '   - macOS: brew install --cask tailscale  (or the Mac App Store app)',
    '   - Linux: curl -fsSL https://tailscale.com/install.sh | sh',
    '2. Run: tailscale up   and walk me through signing in (open the login URL if needed).',
    '3. Run: tailscale status --json   and tell me this machine’s MagicDNS name (Self.DNSName, ends in .ts.net).',
    '4. Remind me to install Tailscale on my phone and sign into the SAME account.',
    '',
    'Do NOT enable "tailscale funnel" or change firewall rules — keep it private to my tailnet.',
    `Finally, print the URL I should open on my phone: http://<that-hostname>:${port}/`,
  ].join('\n');
}
