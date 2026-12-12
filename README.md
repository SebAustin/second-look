# Second Look

Every medical bill deserves a second look: provable errors found, dispute letter drafted, you decide what to send.

Built for the Agent Stack 48 hackathon. Work in progress.

**Live demo:** https://3000-d-6a70686f7879504f6f4f4772.proxy.boxlite.ai (one BoxLite Cloud box)

- Spec: [.scratch/second-look/spec.md](.scratch/second-look/spec.md)
- Tickets: [.scratch/second-look/issues/](.scratch/second-look/issues/)
- Language: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)

## Run it

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000. `pnpm test` runs the audit and letter tests.

## Deploy

```bash
pnpm deploy:boxlite
```

Builds a standalone server, copies it into the `second-look` box on BoxLite Cloud, restarts it and prints the public URL. Re-running updates the same box in place. It reads the keys from `.env.local`; see `.env.example` for the names. The app's keys are set as environment variables on the box when it is first created.

Second Look applies Medicare coding rules and rates. Private insurers are not bound by them. It is not legal or medical advice.
