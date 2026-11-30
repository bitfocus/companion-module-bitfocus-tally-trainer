# companion-module-bitfocus-tally-trainer

Controls the generic training video switcher in the **Bitfocus Tally Trainer** app: a 1 M/E vision mixer with 8 inputs and 3 Aux outputs, built for learning tally and routing in Buttons without hardware.

In the Tally Trainer, choose **Simulate a video switcher → Generic**. Then add this connection with the address of the computer the app runs on and its control port (default 9920).

## Actions

- **Route source to destination**: puts a source on M/E 1 Program, M/E 1 Preview or Aux 1–3 in one step. Buttons routing uses this action.
- **Program: select source**, **Preview: select source**, **Cut**, **Auto** (swaps Program and Preview; the training switcher has no transitions), **Aux: select source**.

## Feedbacks

- **Tally: Program** and **Tally: Preview** for an input (ids `program_tally`, `preview_tally`, as in bmd-atem).
- **Aux: source is**.

## Variables

- `program_source`, `program_label`, `preview_source`, `preview_label`
- `dst_program_src`, `dst_preview_src`, `dst_aux1_src` … `dst_aux3_src`: the active source id of each destination.
- `src_label_<id>`: each input's name.

## Protocol

Newline-delimited JSON over TCP; see `go/tally-trainer-desktop/generic/server.go` in the Buttons repository. The switcher sends `{"type":"state",...}` on connect and after every change; the module sends commands such as `{"cmd":"program","source":3}`.

## Development

TypeScript on `@companion-module/base` 2.0 (module API v2), built with `@companion-module/tools`. Use Node 22 or later and Yarn 4 (through Corepack).

```bash
corepack enable
yarn install
yarn build      # compile src/ to dist/
yarn test       # build, then run the tests in test/
yarn lint
yarn package    # build the .tgz the module store distributes
```

- `src/main.ts`: the module instance (default export) and `UpgradeScripts`.
- `src/definitions.ts`: actions, feedbacks, variables and presets.
- `src/switcher.ts`: the connection to the switcher and its control protocol.
- `src/types.ts`: the module's config, action, feedback and variable types.

To load it in Buttons while you work on it, run `yarn build` (or `yarn dev` to rebuild on change), then add the repository folder under **Settings → Configuration data → Local module paths**.
