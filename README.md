# Second Look

Every medical bill deserves a second look: provable errors found, dispute letter drafted, you decide what to send.

Built for the Agent Stack 48 hackathon. Work in progress.

- Spec: [.scratch/second-look/spec.md](.scratch/second-look/spec.md)
- Tickets: [.scratch/second-look/issues/](.scratch/second-look/issues/)
- Language: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)

## Run it

```bash
pnpm install
pnpm dev
```

Then open http://localhost:3000. `pnpm test` runs the audit module tests.

Second Look applies Medicare coding rules and rates. Private insurers are not bound by them. It is not legal or medical advice.
