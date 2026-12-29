# BloodyUI

UI components for [Blood](https://blood-lang.org) apps, built on Blood's native `ui` package.

Blood is pre-alpha and breaks compatibility between releases. This project uses Blood 0.0.26.

## Layout

| Path | Contents |
| --- | --- |
| `lib/` | The `bloodyui` library |
| `gallery/` | An app that shows every component |

## Styling

Components and apps style boxes with class strings. A `const` parses its string at compile time, so drawing never parses text and a misspelled class fails the build:

```blood
const PANEL: bloodyui.Class = bloodyui.css("w-80 p-4 gap-2 rounded-lg border bg-card hover:bg-accent")
const WIDE_PANEL: bloodyui.Class = PANEL.with("w-full")

let panel = PANEL.frame(mut v, theme)
v.col("panel", panel) { mut v => bloodyui.text(mut v, theme, "title", "Hello", TITLE) }
```

- Later classes win.
- Color names such as `card` come from `Theme`. Change its fields to restyle every component.
- `Class.with_utilities` takes a function that adds your app's own classes.

Run your window with `bloodyui.run` instead of `ui.run`. It adds what `ui.run` doesn't have:

- a hand over controls and an I-beam over text fields
- text selection by dragging, Shift-click, double-click and triple-click
- a scrollbar you can drag, in every `scroll_area`. It shows while the pointer is over the area, brightens as the pointer gets closer and never moves the content
- moving the window by dragging a `window_drag_area`, such as your app's header
- the pulse on a `skeleton`

`bloodyui.run` needs `bloodyui.WindowMoveHost` next to `ui.WindowHost` in your `provide` block, and your `package.blood` needs `allow_ffi: true` on the `bloodyui` dependency. Dragging the window works on Wayland, macOS and Windows. On X11, use the window manager's title bar.

## Menus and overlays

Draw these in a stack that fills the window, from state your app keeps:

- `dialog`, `command_menu` and `toast` go last.
- `click_away` goes first in that stack while a `select` is open. It closes the menu on Escape or a click elsewhere.

`command_shortcut` opens the command menu on ⌘K, or Ctrl+K on Linux and Windows. Pass each `CommandEvent` to `CommandState.update`, which returns the command to run.

## Fonts

Text uses the system's sans-serif font. The Nix package and shell use Inter and Geist Mono on Linux.

## Develop with Nix

Run `nix develop`, or `direnv allow` if you use direnv. The shell has Blood, Clang and the native libraries that `ui` needs.

| Command | Does |
| --- | --- |
| `nix run .#dev` | Opens the gallery and reopens it with your changes on every save |
| `nix run` | Opens the gallery |
| `nix flake check` | Checks, tests, lints and builds everything in a sandbox |
| `nix fmt` | Formats the Nix files |

`nix run .#dev -- --page "Radio group" --light` opens a page in the light theme.

On Linux, opening a window needs a Vulkan driver.

In a butter checkout, Nix needs butter's Git index. Put this in `.butter.override.toml` before you run Nix:

```toml
[git]
index = true
```

## Develop without Nix

Install Blood 0.0.26 and the [native dependencies of `ui`](https://github.com/anomalyco/blood/blob/v0.0.26/pkg/ui/README.md#add-it-to-a-project).

## Commands

```sh
blood check
blood test
blood lint
blood bench gallery
blood run gallery.main
```

## Update Blood

1. Change `toolchain` in `workspace.blood`, and the version in this file.
2. Run `nix flake update blood-nix` if you use Nix.
3. Run `blood pkg update`, then `blood rewrite --to X.Y.Z` to preview the migration. Add `--apply` to write it.
