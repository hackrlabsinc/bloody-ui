# BloodyUI

UI components for [Blood](https://blood-lang.org) apps, built on Blood's native `ui` package.

Blood is pre-alpha and breaks compatibility between releases. This project uses Blood 0.0.26.

## Layout

| Path | Contents |
| --- | --- |
| `lib/` | The `bloodyui` library |
| `gallery/` | An app that shows every component |

## Develop with Nix

Run `nix develop`, or `direnv allow` if you use direnv. The shell has Blood, Clang and the native libraries that `ui` needs.

| Command | Does |
| --- | --- |
| `nix run` | Opens the gallery |
| `nix flake check` | Checks, tests, lints and builds everything in a sandbox |
| `nix fmt` | Formats the Nix files |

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
blood run gallery.main
```

## Update Blood

1. Change `toolchain` in `workspace.blood`, and the version in this file.
2. Run `nix flake update blood-nix` if you use Nix.
3. Run `blood pkg update`, then `blood rewrite --to X.Y.Z` to preview the migration. Add `--apply` to write it.
