# Security policy — Design System Linker

## What is in scope
- **The Figma plugin** (this repository: `src/`, built to `dist/`).
- **The license server** we host on Cloudflare Workers (`workers/verify/`, `dsl-license-verify.rushlex.workers.dev`).

Out of scope: Figma itself (report to [Figma](https://www.figma.com/security/)), and Polar, our payment provider (report to [Polar](https://polar.sh)).

## What data we handle
- The plugin never sends design or file data out of Figma.
- To check a Pro license, it sends only the license key, a SHA-256 hash of the Figma user id (combined with the plugin id), and the plugin id to our license server.
- The server keeps one record per key (named by a hash of the key id): the hashed user id, the date the key was bound, and past reset dates. Only the developer can access it.

## How to report a vulnerability
- Email **rushxoxo84@gmail.com** with the subject `Security`.
- Please include what you found, the steps to reproduce it, and the impact you expect.
- Please do not open a public GitHub issue for a security problem, and give us a reasonable time to fix it before you share details publicly.
- Please do not test against other people's license keys or accounts, and do not run load or denial-of-service tests against the license server.

## What happens next
1. We reply within 2 business days to confirm we received your report.
2. We check the report and tell you whether we can reproduce it.
3. We fix confirmed issues as quickly as we can and tell you when the fix is released.
4. With your permission, we credit you in the release notes.

We are an independent developer, so we do not run a paid bug bounty.
