# Contributing to OpenTerminal

You can write in English or Spanish.

## If you work at a terminal

What we need most is somebody who knows the operation. Open an issue and say what is wrong, what is missing or what your terminal does in another way. You do not need to know how to program.

Never attach real data. Replace container numbers, vessels, companies and people with made-up ones before you share a file.

## If you write code

1. Install [Bun](https://bun.com/docs/installation) 1.5 or later and run `bun install`.
2. `bun run dev` opens the viewer and reloads it on every change.
3. Make your change, with a test that fails without it.
4. Run `bun run check` and `bun run test`. The whole suite takes a while: to run one file, use `bun test --timeout 500000 tests/name.test.js`.
5. Open a pull request that does one thing.

For anything large, open an issue first, so that nobody works for nothing.

The rules of the code are in [mandatory.md](mandatory.md), in Spanish. The ones that surprise people most:

- Everything in the port is a function of time. There is no state that builds up from frame to frame.
- No new dependencies without agreeing on them first.
- Every text of the interface is written in Spanish and has its English version in `src/i18n`. A test fails if one is missing.
- Comments say why, in English.

What you send goes under the same licences as the project: [Apache 2.0](LICENSE) for the code and CC BY 4.0 for images and documentation.

## If you translate

The texts of the interface are in `src/i18n/en*.js` and the wiki is in `docs/wiki`. To add another language, open an issue first.

## Where to start

The issues labelled [good first issue](https://github.com/nats0x/openterminal/labels/good%20first%20issue) are small and do not need you to know the whole project.
