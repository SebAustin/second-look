# 02: Deploy the app to a public URL on BoxLite Cloud

**What to build:** The walking skeleton is reachable by anyone at an HTTPS URL served from one long-lived BoxLite Cloud box, and redeploying is one command. Needs the team leader's BoxLite key and coupon.

**Blocked by:** 01

**Status:** done

- [x] The app is served from a BoxLite Cloud box that does not idle-stop during judging
- [x] The public URL loads in an ordinary browser with no account; result recorded in the README
- [x] If the URL does not work in a browser, the web app is deployed to Vercel instead and that decision is recorded (not needed: it works)
- [x] One documented command redeploys the current code
- [x] No secret is committed

## Comments

- Deployed with `pnpm deploy:boxlite` to box `second-look` (image `node:24-slim`, 1 vCPU, 2 GiB, idle-stop and auto-delete off). Public URL: https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai
- The tunnel URL works directly in a browser (checked in Chrome: page renders, fonts load, the client code runs). BoxLite's tunnels page says this is "not covered", so treat it as working but unsupported.
- Verified on the live site: the pages return 200, the audit endpoint works, the reader reaches Anthropic from the box, and an uploaded PDF goes through a Sandcovery sandbox (48 s).
- Not verified: how long the URL stays valid, behaviour after the box restarts, and the letter route on the live site.
- File transfer cannot write under `/tmp` in the box; the bundle goes to `/workspace`.
- The app's API keys live in the box's environment. Changing a key means recreating the box (delete it, then redeploy). BoxLite's Secrets feature would keep them out of the guest; not used yet.
- Known wart: an unknown sample id (`/samples/nope`) answers 200 with a not-found page instead of 404 in the production build.
