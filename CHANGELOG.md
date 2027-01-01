# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.18.0] - 2026-12-31

### Added

- `scroll_target` scrolls the `scroll_area` around it to a part of a long panel, such as what someone just added.

## [1.17.0] - 2026-12-31

### Added

- `ViewerOptions.ignores_arrows` leaves the arrow keys of an `image_viewer` to your app, such as to move what is selected.
- Ctrl+A or ⌘A selects everything in a `tree` with `is_multiple`.

## [1.16.0] - 2026-12-31

### Added

- `FileBrowserOptions.focus_id` says what should get keyboard focus when a `file_browser` opens: the name of the new file, or the files.

### Changed

- `FileBrowserState.set_name` selects the name without its ending, so that typing replaces it.

## [1.15.0] - 2026-12-31

### Added

- `slider_row_f64` and `knob_f64`, with `SliderRowState.update_f64`, for values that need all digits of an `f64`.
- `SliderRowOptions` has a `unit` after the number, a `value_width`, and a `name` for screen readers. A `slider_row` with an empty label starts with its track.
- `SliderRowOptions.is_endless` lets a `knob` turn around any number of times, for angles.
- A `color_picker` can have an eyedropper button, with `ColorPickerState.has_eyedropper`. Your app picks the color and passes it to `picked`.
- `truncate` in `css()` keeps text on one line that ends in an ellipsis, and `tabular-nums` gives all digits the same width.
- `ClipTimelineState.show_track` scrolls to a track.
- `layer_thumbnail` and `name_field`, the parts of a `layer_list`, for lists of your own.
- `CurveOptions.has_diagonal`, which is off for curves that change nothing when they are flat, such as for hues.
- Several items of a `tree` can be selected and dragged together, with `TreeOptions.is_multiple`.
- The columns of a `data_table` can be resized, with `TableOptions.can_resize_columns`.
- `Field.selects_all` selects all of the value once the field gets keyboard focus from a key or from your app.

### Changed

- A slider, slider row, fader, knob, number field or time field gives up keyboard focus after a drag, so that the keys of your app work again. It keeps focus from Tab and from a click that changes nothing, except for `slider`.
- Choosing a hue in a `color_picker` while the color is white or black shows that hue.

## [1.14.0] - 2026-12-31

### Added

- `file_drop` tells where files from another app are over the window, and which ones were dropped. So far it only works on Wayland.

## [1.13.0] - 2026-12-31

### Added

- `TextAreaEvent.asks_undo` and `asks_redo`, with `TextAreaState.edit_count`, let an app with its own undo history use it for a `text_area` too.

## [1.12.0] - 2026-12-31

### Added

- `TextAreaState.selected` and `select_bytes` read and change the selection of a `text_area`, and `is_active` and `focus_id` tell about its keyboard focus. With these, an app can edit text in other places, such as right on a canvas.
- A `TreeItem` can have a `tint`, the color of its icon.
- With `TextAreaState.keeps_selection`, the selection stays visible in gray while something else has keyboard focus.

## [1.11.0] - 2026-12-31

### Added

- A `KeyframeRow` can have a `wave`, which draws the waveform of its sound on the bar or below the keyframes. `WaveColumns.silent` makes the columns to fill in.

## [1.10.1] - 2026-12-31

### Fixed

- A `clip_timeline` keeps its zoom and place when an edit makes its clips shorter.

## [1.10.0] - 2026-12-31

### Added

- `level_meter`, for one or more channels of sound, with peaks, lights for what is too loud, and lines for a target loudness.
- `fader` and `knob`, for the volume and pan of a track. They share their state with slider rows.
- `decibels`, `gain_of`, `format_level` and `LevelScale`, for levels in decibels.
- `Cursor` has tools for editing video, such as `TrimStart`, `Roll`, `Slip` and `Razor`. `tool_badge` draws a small picture of the tool next to the pointer, and a `clip_timeline` does that itself.
- `ClipTimelineOptions.has_ruler_marks`, which is off for a timeline with a `time_ruler`.

### Changed

- A `clip_timeline` shows which edge a trim moves. Screen readers say which track its clip is on, and whether it is disabled or offline.

## [1.9.0] - 2026-12-31

### Added

- `time_ruler`, a ruler for timelines in timecode, frames or seconds, with a playhead, a range, markers and colored bars.
- `keyframe_timeline`, rows with bars and keyframes that can be moved and trimmed, such as for layers and their animated properties.
- `graph_editor`, curves of values over time with keyframes and handles. `graph_points` makes the curves.
- `TimelineSpace.zoomed`, `scrolled`, `showing` and `within`, to change which part of a timeline is in view.

## [1.8.0] - 2026-12-31

### Added

- `clip_timeline`, the timeline of a video editor. It has tracks with clips, transitions, thumbnails, waveforms, keyframes and fades, and stays quick with tens of thousands of clips.
- `time_field`, for a timecode or another time that is dragged or typed.

## [1.7.0] - 2026-12-31

### Added

- `visible_part`, for a long list in a `scroll_area`. It tells which rows show, so that an app can draw the others without their content.

### Changed

- A `tree` that `fits` draws only the rows that the scroll area around it shows. The others keep their place, and screen readers still find them.
- `histogram` draws about half as many triangles, which made up a third of the time that a window with one took to draw.
- `slider_row` handles its keys in the two handlers that it already has for the pointer, not in 28 more, so panels with many rows draw a bit faster.

### Fixed

- Items and anything else dropped on a `tree` that `fits` go to the row under the pointer after the panel around it scrolled, and to none where the panel hides the tree.

## [1.6.1] - 2026-12-30

### Changed

- Dragging thousands of selected layers in a `layer_list` no longer slows down with the square of their number.

## [1.6.0] - 2026-12-30

### Added

- `share_gpu`, `shared_gpu` and `show_gpu_texture`, for apps that draw pictures on the graphics card that draws the window, and show them without a copy through the CPU. So far only on Linux.
- `ui.Stamp` for `ToolStripState`, for a `tool_strip` in a `ui.View.memo`.

### Changed

- `run`, `run_with` and `Loop` draw the view once per frame during a drag or while the wheel turns, not once more after each message. The app still gets every move, and other events still find the view as the last message left it.
- `icon` takes less than half the time, because an app no longer reads the paths of icons while it draws.
- A `ui.View.memo` around a `toolbar_button`, a `tool_strip` or the edge of a `split` is used again while nothing in it changes. They kept a spring at rest for it before, which stopped that.

## [1.5.0] - 2026-12-30

### Added

- `ViewerOptions.ignores_hover`, for while an app shows nothing at the pointer, so that moving it over an `image_viewer` draws nothing. `ImageViewerState.hovered` tells where the pointer is.

### Changed

- `run` and `run_with` join moves of the pointer while no button is down, so a fast mouse no longer draws the view many times in a frame. Drags still get every move.

## [1.4.0] - 2026-12-29

### Added

- A license: the GNU General Public License, version 3 or later.
- `ViewerOptions.is_free`, for an `image_viewer` whose picture can go anywhere and get smaller than the viewer, and `min_ratio`, the smallest zoom.
- `ViewerOptions.cursor`, how the pointer looks while an app's tool is active. `Cursor` has new looks for it: `Crosshair`, `Move`, `ResizeFalling`, `ResizeRising` and `Hidden`.
- `ImageViewerState.space_now`, `space_with` and `corner`, to convert between the picture and the window outside of drawing.
- `layer_list`, the layers of a document with groups, thumbnails, masks, eyes and color labels. Layers can be selected together, renamed in place and dragged to any place.
- `number_field`, a small field for a number with a unit, for dense panels. It can be dragged, stepped and typed, also as a calculation such as `100/3+2`, and shows a dash for different values.
- `tool_strip` and `tool_flyout`, an editor's tools in one or more columns or in a row. Tools can share a button, which shows the last one, and a long press, a right click or an arrow key opens the rest.
- `TipSide.Right`, for a `toolbar_button` in a bar on the left.
- `gradient_editor`, a bar to add, move and remove the colors of a gradient and the midpoints between them, `gradient_bar`, which only shows a gradient, and `gradient_color`, its color at any place.
- `document_tabs`, tabs for open documents that can be closed, dragged and scrolled, with a dot for unsaved changes.
- `ruler`, for the top or left edge of an `image_viewer`, in pixels, inches, millimeters, centimeters, points or percent. It marks the pointer, and guides can be pulled out of it.
- `panel_section`, a part of a dense panel that opens and closes, with room for small buttons next to its title.

### Fixed

- In browsers, `pixels_per_point` and `image_viewer` know the scale of the display.
- In browsers, images from `ui.Window.upload_image` come back after the system resets the GPU.

## [1.3.0] - 2026-12-29

### Added

- A ring shows which control has keyboard focus. It appears for keys, not for clicks.
- `ViewerOptions.ignores_wheel`, for an `image_viewer` in a panel that scrolls. The wheel scrolls the panel, and zooms only with Ctrl or ⌘.

### Fixed

- The edges of `histogram`, of the tones behind a `curve_editor` and of their triangles are smooth on displays with one pixel per point. They also take less time to draw.
- Menus over a dialog have a solid background, so that the dialog no longer shines through them.

## [1.2.0] - 2026-12-29

### Added

- `menu`, for menus from a button or at the pointer, with icons, shortcuts, checks and menus inside menus. `menu_bar` is a row of them.
- `dialog_with`, a `dialog` of any size, with or without space around its content.
- `histogram`, for the tones of a picture, with buttons for clipped ones and drags.
- `curve_editor`, a curve through points that can be moved, with a histogram, a second curve and regions. `curve_samples` makes a smooth curve.
- `color_wheel`, a disc or a ring to pick a hue and a saturation, and `hsv`.
- `color_picker`, a panel to pick any color, and `color_swatch`, a button that opens it.
- `rating`, five stars, and `color_dots`, a choice of color labels. `color_dot` is one of them on its own.
- `progress_ring`, a small circle that fills up.
- `file_browser`, to open files, pick a folder or save, from entries that your app reads.
- `measured_rect` is public, to open something next to a view.

### Changed

- The number of a `slider_row` has room for seven characters, such as `-10.23`.

### Fixed

- A long label in a `select` stays on one line and fades out at the end, instead of wrapping.

## [1.1.0] - 2026-12-29

### Added

- `run_with`, a `run` that calls your function before each frame, to collect results of background tasks or upload images.
- `slider_row`, a slider on one line with a number that can be typed and scrubbed, for panels with many of them.
- `segmented`, a small choice with text or icons, and `toolbar_button`, an icon with a tooltip and a pressed state.
- `split`, a pane on any side of its content that resizes and collapses.
- `tree`, a list with levels that open and close, with renaming in place, drags and thousands of rows.
- `photo_grid`, a grid or strip of tens of thousands of photos with a selection, a box that selects, drags and keys.
- `image_viewer`, a picture that can be zoomed and moved, with an overlay and pointer events in the picture's pixels.
- `Cursor.ResizeRow`, for edges that move up and down.
- `blood run gallery.shot.main` saves a picture of a gallery page without opening a window.

### Fixed

- Apps outside this repository can use the library. Its package didn't allow the clock that dates need, so give it `caps: [.Clock]`.
- Apps can draw components at the top level, without a parent. `run` crashed for some of them.
- The menu of a `select` opens upwards when there is no room below, and an open `expandable` doesn't cut it off.

## [1.0.0] - 2026-12-29

First release, for Blood 0.0.26.

### Added

- Utility classes, parsed at compile time with `css`, and light and dark themes.
- Buttons, checkboxes, radio groups, switches, selects and sliders.
- Text, search, password, number, phone and one-time code inputs, a text area, and a tags input.
- Date, date range and time pickers.
- An autocomplete that stays smooth with a million options.
- A data table that sorts, filters, selects, pages and expands rows, with rows and columns you can drag.
- A sidebar that resizes, collapses to icons, hides and floats.
- Dialogs, tooltips, toasts, and a command menu on Ctrl+K, or ⌘K on a Mac.
- Tabs, collapsibles, cards, alerts, badges, avatars, progress bars, spinners, skeletons and keyboard keys.
- Scroll areas with a floating scrollbar and faded edges.
- Code blocks with highlighting for Blood, and a copy button.
- All 2,212 icons of Lucide 1.96.0.
- Blur behind overlays, and of the desktop behind the window.
- `bloodyui.run`, which adds text selection, cursors, scrollbars and window dragging to `ui.run`.
- A host that runs an app in the browser, with WebGPU or WebGL2.
- A gallery of every component with example code, also at [bloodyui.com](https://bloodyui.com).

[Unreleased]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.18.0...HEAD
[1.18.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.17.0...v1.18.0
[1.17.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.16.0...v1.17.0
[1.16.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.15.0...v1.16.0
[1.15.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.14.0...v1.15.0
[1.14.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.13.0...v1.14.0
[1.13.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.12.0...v1.13.0
[1.12.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.11.0...v1.12.0
[1.11.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.10.1...v1.11.0
[1.10.1]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.10.0...v1.10.1
[1.10.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.9.0...v1.10.0
[1.9.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.8.0...v1.9.0
[1.8.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.7.0...v1.8.0
[1.7.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.6.1...v1.7.0
[1.6.1]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.6.0...v1.6.1
[1.6.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.5.0...v1.6.0
[1.5.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.4.0...v1.5.0
[1.4.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/hackrlabsinc/bloody-ui/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/hackrlabsinc/bloody-ui/releases/tag/v1.0.0
