# Laqta

Capture your screen, point at things and explain them by voice, and hand it all to an AI agent that
understands what you mean. See [docs/SPEC.md](docs/SPEC.md) for the full intent.

**Status:** just started. There is nothing to download yet.

## Run it

You need Windows 11, [Rust](https://rustup.rs) with the Microsoft C++ build tools, Node.js 24 and pnpm 12.

```powershell
pnpm install
pnpm tauri dev
```

## Develop

The tests and the dependency check need two more tools:

```powershell
cargo install cargo-nextest --version 0.9.154 --locked
cargo install cargo-deny --version 0.22.3 --locked
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for how a change is made and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the map. Work is tracked in GitHub Issues and the
project board; there is no other list.

## Secrets

Laqta needs none today. If that changes, `.env.example` lists them; copy it to `.env`, which is never
committed.

## Licence

[GPL 3.0](LICENSE). You may use, change and share Laqta; if you distribute a changed version, share
its code under the same licence.
