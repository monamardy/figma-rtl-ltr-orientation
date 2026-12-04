# RTL ⇄ LTR Orientation

A Figma plugin that turns Arabic (RTL) components and screens into English (LTR) versions — mirrored and translated — without rebuilding them by hand.

## What it does

- **Adds a `Direction` variant (RTL / LTR)** to components and component sets, mirroring auto layout, alignment, padding and constraints.
- **Deep mode** — handles nested components first, then switches them to LTR inside their parents while keeping instance overrides.
- **Converts whole screens** — creates an English copy next to the original and leaves the Arabic version untouched.
- **Translates Arabic text to English** from a built-in glossary plus your own saved terms, with an editable table for anything missing and optional machine translation.
- **Flips directional icons** (arrows, chevrons) when needed, and skips system parts like the status bar and keyboard.

## Install (development)

1. Download or clone this repo.
2. In the Figma desktop app: **Plugins → Development → Import plugin from manifest…**
3. Select `manifest.json`.

## Usage

1. Work inside a branch or a copy of your file.
2. Select components or screens.
3. Run **Check** first, then **Add LTR**, then **Translate**. For screens, use **Convert screen → English**.

Machine translation uses Google Translate / MyMemory and needs internet access. You can turn it off from the plugin's options.

<img width="1536" height="1024" alt="RTL ⇄ LTR Orientation Feature Banner" src="https://github.com/user-attachments/assets/e86a6e0a-a74e-473e-af2f-9c9dc431e7f9" />

