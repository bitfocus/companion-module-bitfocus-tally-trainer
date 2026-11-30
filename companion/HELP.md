# Bitfocus Tally Trainer

This connection controls the generic training video switcher in the **Bitfocus Tally Trainer** app. The Tally Trainer is a small desktop app for learning and testing tally and routing in Buttons without any hardware.

The training switcher behaves like most professional vision mixers:

- Buttons controls it through this connection: you can route sources to Program, Preview and the Aux outputs, and Cut or Auto.
- It sends its tally out as TSL, the way a Ross, Grass Valley, Sony or Panasonic mixer does, so Buttons receives tally over a TSL connection, not from this connection.

The switcher has one M/E with 8 inputs (Camera 1–4, VT 1, VT 2, Graphics, Bars), Black, and 3 Aux outputs.

> **Note:** For an ATEM, use the Blackmagic ATEM connection instead. The Tally Trainer can also simulate an ATEM (switcher type **ATEM**), which this connection doesn't control.

## Before you begin

- The Bitfocus Tally Trainer app, running on this computer or on another computer Buttons can reach.
- In the Tally Trainer, **Simulate a video switcher** turned on, with the switcher type set to **Generic**.
- To use the switcher's tally in Buttons: a Pro or Enterprise license. **Routing → Tally / UMD** isn't available on a Free installation.

## Set up the connection

1. In the Tally Trainer, check that **Simulate a video switcher** is on and that **Generic** is selected. Note the **Control port** (9920 by default).
2. In Buttons, open **Connect → Connection**, select **Add**, and add **Bitfocus Tally Trainer**.
3. Under **Tally Trainer address**, enter the address of the computer the Tally Trainer runs on. Leave it at `127.0.0.1` if it runs on the same computer as Buttons.
4. Under **Control port**, enter the Tally Trainer's control port.
5. Save the connection.

The connection shows **Connected**, and the Tally Trainer lists it under **Controlled by**. The connection's variables now show what the switcher has on Program and Preview.

## Route with Buttons

This connection supports routing. Buttons creates its ports from the switcher:

| Sources                                       | Destinations                                      |
| --------------------------------------------- | ------------------------------------------------- |
| Black, Camera 1–4, VT 1, VT 2, Graphics, Bars | M/E 1 Program, M/E 1 Preview, Aux 1, Aux 2, Aux 3 |

Use them on **Routing → Route**, in Router Sections and Custom Routers, and in routing Presets, the same way as any router. A route to **M/E 1 Program** puts that source on Program straight away: the training switcher has no transitions. Black counts as the switcher's "nothing" source.

Buttons also reads back what the switcher has on each destination, so changes made on the Tally Trainer's own panel show up in Buttons too.

> **Note:** A Free installation can route through a limited number of routing connections. If **Routing → Route** shows **Free tier limit exceeded**, turn off another routing connection or add a license.

## Get the switcher's tally into Buttons

The switcher sends its tally as TSL, one address per input:

| TSL address | Label                                | Program                   | Preview                    |
| ----------- | ------------------------------------ | ------------------------- | -------------------------- |
| 1–8         | The input's name, such as `Camera 1` | Tally 1 (right lamp), red | Tally 2 (text lamp), green |

1. In the Tally Trainer, turn on **Send tally as TSL** and enter where Buttons listens: **To host** is the Buttons computer's address, and **Port** a free port, such as 9001. Match **Protocol** and **Transport** to the TSL connection in the next step.
2. In Buttons, open **Routing → Tally / UMD → TSL Connections**, add a connection set to **Server (Listen)** on that port, and save it. Its **Received State** lists the 8 inputs, with Program and Preview lit.
3. Turn that into Tally Channels with Providers whose condition is **TSL Server Input**. For example, for Program on Camera 1: address 1, **Colour** **Red**, Tally Channel **Program**, target the Training Switcher's **Camera 1** source.

> **Tip:** **Providers → Quick Setup → Generate tally from a switcher** also works with this connection. It makes one Program and one Preview Provider for each input, driven by this connection's own **Tally: Program** and **Tally: Preview** feedbacks instead of TSL. Use it when the lesson is about Providers and Consumers, and the TSL path when the lesson is about receiving tally from a vision mixer.

## Actions

| Action                          | What it does                                                                                      |
| ------------------------------- | ------------------------------------------------------------------------------------------------- |
| **Route source to destination** | Puts a source on M/E 1 Program, M/E 1 Preview or an Aux output. Buttons routing uses this action. |
| **Program: select source**      | Puts a source on Program.                                                                         |
| **Preview: select source**      | Puts a source on Preview.                                                                         |
| **Cut**                         | Swaps Program and Preview.                                                                        |
| **Auto**                        | Swaps Program and Preview, like Cut. The training switcher has no transitions.                    |
| **Aux: select source**          | Routes a source to Aux 1, 2 or 3.                                                                 |

## Feedbacks

| Feedback           | True while                                        |
| ------------------ | ------------------------------------------------- |
| **Tally: Program** | the chosen input is on Program. Red by default.   |
| **Tally: Preview** | the chosen input is on Preview. Green by default. |
| **Aux: source is** | the chosen Aux output has the chosen source.      |

## Variables

| Variable                                                                             | Value                                                    |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| `program_source`, `preview_source`                                                   | The id of the source on Program or Preview (0 is Black). |
| `program_label`, `preview_label`                                                     | The name of that source, such as `Camera 3`.             |
| `dst_program_src`, `dst_preview_src`, `dst_aux1_src`, `dst_aux2_src`, `dst_aux3_src` | The id of the source on each destination.                |
| `src_label_1` … `src_label_8`                                                        | Each input's name.                                       |

## Presets

- **Program** and **Preview**: one button per input, lit red or green while that input is on the bus.
- **Transition**: **CUT** and **AUTO**.

## If you get stuck

| What you see                                                            | What to try                                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The connection stays on **Connecting** or shows **Connection failure**. | Check that the Tally Trainer is running with **Generic** selected, and that the address and **Control port** match. If it runs on another computer, check that its firewall lets the control port through.                                    |
| **Routing → Route** shows **Free tier limit exceeded**.                 | Turn off another routing connection, or add a license.                                                                                                                                                                                        |
| The TSL connection's **Received State** stays empty.                    | In the Tally Trainer, check that **Send tally as TSL** is on, and that host, port, protocol and transport match the Buttons TSL connection. The Tally Trainer sends over UDP whether or not anything listens, so its log can't tell you this. |
| The Tally Trainer reports a port already in use.                        | Another program, often Buttons itself, already listens on that port. Give the Tally Trainer's TSL display or the Buttons TSL connection another port.                                                                                         |
