# BloodyUI

UI components for [Blood](https://blood-lang.org) apps, built on Blood's native `ui` package. [Try them in your browser](https://bloodyui.com).

Blood is pre-alpha and breaks compatibility between releases. This project uses Blood 0.0.26.

## Layout

| Path | Contents |
| --- | --- |
| `lib/` | The `bloodyui` library |
| `gallery/` | An app that shows every component |
| `gallery/samples/` | The example code on each page of the gallery |
| `web/` | The host that runs an app in a browser |
| `www/` | The website |

## Styling

Components and apps style boxes with class strings. A `const` parses its string at compile time, so drawing never parses text and a misspelled class fails the build:

```blood
const PANEL: bloodyui.Class = bloodyui.css("w-80 p-4 gap-2 rounded-lg border bg-card hover:bg-accent")
const WIDE_PANEL: bloodyui.Class = PANEL.with("w-full")

let panel = PANEL.frame(mut v, theme)
v.col("panel", panel) { mut v => bloodyui.text(mut v, theme, "title", "Hello", TITLE) }
```

- Later classes win.
- `truncate` keeps text on one line that ends in an ellipsis, and `tabular-nums` gives all digits the same width.
- Color names such as `card` come from `Theme`. Change its fields to restyle every component.
- `Class.with_utilities` takes a function that adds your app's own classes.

Run your window with `bloodyui.run` instead of `ui.run`. It adds what `ui.run` doesn't have:

- a hand over controls and an I-beam over text fields
- text selection by dragging, Shift-click, double-click and triple-click
- a scrollbar you can drag, in every `scroll_area`. It shows while the pointer is over the area, brightens as the pointer gets closer and never moves the content
- moving the window by dragging a `window_drag_area`, such as your app's header
- the pulse and the light on every `skeleton`
- a grabbing hand over the grips of a data table, on Wayland and macOS, and the looks that tools of an `image_viewer` pick
- the fade at the edge of a `fading_text` that has too little room, and the movement that shows the rest of it

`bloodyui.run` needs `bloodyui.NativeHost` next to `ui.WindowHost` in your `provide` block, and your `package.blood` needs `allow_ffi: true` on the `bloodyui` dependency. Dragging the window works on Wayland, macOS and Windows. On X11, use the window manager's title bar.

Use `bloodyui.run_with` if your app has background tasks, or uploads images while it runs. It also calls a function of yours before each frame, which can change the state and the window.

In that function, `bloodyui.file_drop` tells where files from another app are over the window, so that you can show where they would go. Once they are dropped, it returns their `paths`. So far this only works on Wayland.

## Icons

`icon` draws any of the 2,212 icons of [Lucide](https://lucide.dev) 1.96.0, by its name there: `arrow-down` is `.ArrowDown`. The gallery's Icons page searches them by name or tag, and copies the code of the one you click.

```blood
bloodyui.icon(mut v, "bell", .Bell, 16.0, t.foreground)
```

`lib/lucide.blood` has their paths, and `lib/licenses/lucide.txt` their license. To update both, unpack the [`lucide-static`](https://www.npmjs.com/package/lucide-static) npm package, run `blood run gallery.lucide.main -- path/to/package`, and copy its `LICENSE` over `lib/licenses/lucide.txt`.

`tile_grid` is the grid on that page. It draws only the tiles in view, so it can hold any number of them.

## Text fields

`input`, `search_input`, `password_input`, `number_input` and `phone_input` all take a `Field`: a label, placeholder, description, error, icon, and a prefix or suffix such as `$` or `%`. With `selects_all`, all of the value is selected once Tab or your app puts keyboard focus on the field. That needs `bloodyui.run`.

`input` and `search_input` send you the new text. The others need more than text, so keep their state in your app and pass each event to its `update`:

- `PasswordState` has the password in `value`. The field shows dots until someone reveals it.
- `NumberState` has the number in `amount`, counted in its last decimal, so with `decimals: 2` an amount of 1250 is 12.50. `NumberOptions` sets the limits, the step and the decimals. The field groups digits while you type, and goes back within its limits when you leave it. The buttons at its ends and the Up and Down keys step it, and Shift makes a step ten times as big.
- `PhoneState` has the two-letter code of its `country`, and `number()` returns the number like `+14155550123`. A number typed or pasted with a `+` picks its country. `is_possible()` only checks the length, so confirm important numbers with a message.
- `CodeState` has the digits of a `code_input` for one-time codes, and its `update` returns `true` once the code is complete. Pasting a code fills every box.
- `DateState` has the `date` of a `date_input`, which people can type, step with the arrow and Page keys, or pick from a calendar.
- `DateRangeState` has the first and last date of a `date_range_input`, which offers common ranges next to its calendar.
- `TimeState` has the `minutes` since midnight of a `time_input`. People can type `930`, `21:30` or `9:30pm`, or pick from a list. `has_am_pm` changes how times are shown.
- `TagsState` has the `tags` of a `tags_input`. Enter or a comma adds one, Backspace removes the last, and tags wrap at the width you pass.

Phone, date and time inputs open a menu. While their `is_open()` is true, draw a `click_away` that closes it, as for a `select`.

Start both date states with `bloodyui.today()`, and use `CalendarOptions` for the first and last date to allow and for the day a week starts on.

A `slider` has no state of its own. It sends you the new value, already on one of the steps in its `SliderOptions`.

## Drawing on the graphics card

An app can draw pictures on the device that draws its window, and show them without a copy through the CPU. Provide `bloodyui.GpuHost`, and call `share_gpu` before opening the window. After that, `shared_gpu` returns the `WGPUDevice` of wgpu-native, for your own C code. It is `None` where sharing doesn't work, which is everywhere but on Linux so far, so keep a way to draw on the CPU.

```blood
bloodyui.share_gpu()
let window = ui.Window.open(800.0, 600.0, "Paint", .Dark, .Standard {})
if bloodyui.shared_gpu() is .Some(gpu) {
    let texture = my_texture(gpu.device)
    image = bloodyui.show_gpu_texture(mut window, ui.ImageId.none(), texture.view)
}
```

The image shows whatever the texture has in it, so draw on it again at any time and ask for another frame.

## Slider rows

`slider_row` is a slider on one line, with its label on the left and its number on the right, for panels with many of them. Drag the track, or scrub the label or the number sideways. Hold Shift for a finer drag. Click the number to type one, and double-click the label or the thumb to go back to `default_value`. A row without a label starts with its track, so give it a `name` for screen readers. `unit` shows after the number.

For values that need all digits of an `f64`, use `slider_row_f64` or `knob_f64` with `SliderRowState.update_f64`.

A drag that changed the value gives up keyboard focus at its end, so that the keys of your app work again. The same goes for `slider`, `fader`, `knob`, `number_field` and `time_field`. Someone who got there with Tab keeps it.

All rows in a window can share one `SliderRowState`. Its `update` returns the new value, and `is_final` says when to add an undo step, so a whole drag is one. During a drag, `mods` returns the keys that are held:

```blood
.Exposure(event) => if s.rows.update(move event, mut cmds) is .Some(change) {
    s.exposure = change.value
    if change.is_final { s.save_undo() }
}
```

In `SliderRowOptions`, `origin` is where the fill starts, `middle` puts any value halfway along the track, and `track` replaces the fill with a gradient through two or more colors. With `has_auto`, Shift and a double-click on the label send `SliderRowEvent.Auto`, for apps that can find the best value.

## Number fields

`number_field` is a small field for a panel with many numbers, such as positions and sizes. A click edits the number, a drag to the side changes it, and the arrow keys step it. Shift makes a step ten times as big, and Alt a tenth. People can type calculations such as `100/3+2`, or `50%` for half of the current value.

All fields in a window can share one `NumberFieldsState`. Its `update` returns a `Change` during a drag and a `Commit` for a value to keep, so a whole drag is one undo step:

```blood
.Width(event) => match s.fields.update(move event, mut cmds) {
    .Some(.Change(width)) => s.width = width
    .Some(.Commit(width)) => { s.width = width; s.save_undo() }
    .None => ()
}
```

`NumberFieldOptions` sets the icon, unit, limits, step and decimals. Pass `None` as the value when several selected things have different ones. While `is_editing()` is true, leave your app's shortcuts without modifiers alone.

## Clip timeline

`clip_timeline` is the timeline of a video editor: tracks with clips, transitions and gaps, with pictures above a divider and sound below it. It draws only what is in view, so it stays quick with tens of thousands of clips. Times are whole ticks, and `ticks_per_second` says how long one is. `ClipTimelineState.show_track` scrolls to a track.

It changes none of the clips. `ClipTimelineState.update` returns a `TimelineAction`, and the app does the edit:

```blood
.Timeline(event) => match s.timeline.update(event, s.tracks, s.marks, options, { event => .Timeline(event) }, mut cmds) {
    .Some(.Press { hit: .Ruler, at, .. }) => s.marks.playhead = at
    .Some(.Press { hit: .Clip(clip), .. }) => s.select(clip.id)
    .Some(.Drag(drag)) => s.drag(drag)
    _ => ()
}
```

A `TimelineHit` says what is under the pointer: a clip, one of its edges, a cut, a transition, a fade, a keyframe, a header or nothing. A `Drag` has the one that it started on, how far it went in ticks and tracks, and a phase. Show what a drag would do with `TimelineMarks`, which has ghosts, a snap line, selected edit points and a small text, and change the clips at `Drop`. For a file from another panel, `place_at` returns the track and time under it.

- Give each track a new `revision` whenever anything in it changes. Other tracks aren't drawn again, and the playhead moves without drawing any clip. With `revision: 0` a track is always drawn again.
- The app draws the headers and the ruler in callbacks. `TimelineSpace` converts between times and points. For a `time_ruler`, set `ruler_height` to `TIME_RULER_HEIGHT` and turn `has_ruler_marks` off.
- `cursor` sets how the pointer looks over the tracks. Systems have no pointers for tools such as `Razor` or `Slip`, so a small picture of the tool goes along with the closest one. `tool_badge` draws it elsewhere.
- `thumbnail` returns the picture for a time in the source of a clip, or `ui.ImageId.none()` while it loads. `wave` fills in the lowest and highest sample of each column.
- The wheel scrolls through time, with Ctrl or ⌘ through the tracks, with Alt it zooms, and with Shift it makes tracks taller. The ends of the bar at the bottom zoom too.

## Time field

`time_field` is a time that can be dragged sideways, typed or stepped with the arrow keys. The app writes and reads the text, so it can be a timecode, frames or seconds:

```blood
time_field(mut v, t, "playhead", "Playhead", s.time, options, s.fields, { time => timecode(time) }, { typed => read_timecode(typed) }) { move event => .Time(move event) }
```

A drag adds `step` for each point, and ten times that with Shift. All fields in a window can share one `TimeFieldsState`. Its `update` returns a `TimeChange`, and `is_final` says when to add an undo step.

## Sound mixers

`fader` sets a volume in decibels, and `knob` a value such as the pan. Both share `SliderRowState` with slider rows, so one state is enough for a whole mixer, and `is_final` says when to add an undo step:

```blood
.Volume(event) => if s.rows.update(move event, mut cmds) is .Some(change) { s.volume = change.value }
```

Hold Shift for a finer drag, and double-click to go back to `default_value`. A fader also takes the wheel. `SILENCE` is the bottom of its usual scale, and `gain_of` turns a level into what to multiply samples with. For angles, make a knob `is_endless`, with `min` and `max` one turn apart.

`level_meter` shows how loud each channel is. Give `LevelMeterState.feed` the loudest level of each channel for every frame, and how many seconds that was. It lets the bars fall slowly, holds their peaks and turns on a light when a channel is too loud, until someone clicks the meter:

```blood
.Played { left, right, seconds } => s.meter.feed([decibels(left), decibels(right)], seconds)
```

`LevelScale` says where levels are on a fader or meter. `targets` are lines across the bars, such as at -23 for a loudness in LUFS.

## Tool strips

`tool_strip` shows an editor's tools as a column, as several columns or as a row. Each `ToolGroup` is one button. When it has more than one tool, the button shows the last one that was used, with a small corner. A long press, a right click or an arrow key opens the flyout with all of them. Letting go over a tool after a long press picks it.

The flyout goes over everything else, so draw `tool_flyout` last, in a stack that fills the window:

```blood
bloodyui.tool_strip(mut v, t, "tools", "Tools", groups(), options, s.tools) { event => .Tools(event) }
bloodyui.tool_flyout(mut v, t, "more-tools", groups(), options, s.tools) { event => .Tools(event) }
```

Pass events to `ToolStripState.update`, and read the tool's id from `active`. Shortcuts only show in tooltips and in the flyout: handle the keys in your app and call `pick`.

## Gradients

`gradient_editor` edits a list of `GradientStop`s, which are sorted from 0 to 1. The alpha of a stop's color is its opacity, and `middle` is where the color is halfway to the next one. A click adds a stop, and a drag moves it. Dragging it out or pressing Delete removes it, but two always stay. The arrow keys move the selected handle, and Page Up and Page Down select another.

```blood
.Gradient(event) => match s.gradient.update(event, s.stops) {
    .Some(.Change(stops)) => s.stops = stops
    .Some(.Commit(stops)) => { s.stops = stops; s.save_undo() }
    .None => ()
}
```

To edit a color, put a `color_swatch` next to it for the stop at `s.gradient.selected_stop()`. `gradient_bar` only shows a gradient, such as in a list of presets. `gradient_color` returns the color at any place, so that an app can draw the same gradient.

## Document tabs

`document_tabs` shows open documents. A click picks a tab, a middle click closes it, and a drag moves it. A dot marks unsaved changes and turns into the close button under the pointer. When tabs get too narrow, the wheel scrolls them, and a newly picked one comes into view. For the tab with keyboard focus, Enter picks, Delete closes, and Alt with an arrow key moves.

Your app keeps the list. Do what `Pick`, `Close`, `Move` and `New` say, and pass every event to `DocumentTabsState.update`. `moved_tab` returns the list in its new order.

## Rulers

`ruler` goes above an `image_viewer`, or to the left of it with `is_vertical`. Its numbers and ticks follow the zoom. `unit` and `pixels_per_inch` set what they count, `origin` is the pixel where they start, and `marker` marks a pixel, such as the one under the pointer. Give it `ImageViewerState.space_with` with the options of the viewer:

```blood
bloodyui.ruler(mut v, t, "above", s.viewer.space_with(options), bloodyui.RulerOptions {}) { event => .Ruler(event) }
```

A drag out of a ruler sends `Pull` with points in the window, then `Drop` for a guide to keep or `Cancel`. The app draws the guides. `RULER_SIZE` is how thick a ruler is, for the corner where two meet.

## Panel sections

`panel_section` is a part of a dense panel, such as an inspector. Its title shows or hides what is below, and small buttons can be at its right end, which stay while it is closed. The app keeps whether it is open. For content on a page, use `collapsible`.

## Text area

`text_area` takes text with several lines. Your app keeps a `TextAreaState`, passes every `TextAreaEvent` to its `update`, and reads the text from `value`. The field grows with its text from `rows.min` to `rows.max` lines, then scrolls. Enter starts a new line. Ctrl+Enter, or ⌘Enter on a Mac, is left for your app, for example to send a message.

It draws only the lines in view, but wraps the whole text each frame. With 100 KB of text, a frame of the gallery takes about 0.45 ms.

Copying and pasting only works in windows that run with `bloodyui.run`. Text that reads from right to left shows, but the caret and the selection aren't in the right place in it yet.

## Autocomplete

`autocomplete` searches a list of any length, for one value or several. Your app owns two things:

- An `OptionList` with the labels. Several fields can share it. Add to it whenever more options arrive, then send `.Search` so that an open list finds them.
- An `AutocompleteState`, with the rows in `picked`. Set `is_multiple` to pick more than one. Each one gets its own remove button, and another button clears them all.

People can type any words of a label in any order. Labels that start with the search come before the rest. A search takes at most a small part of each frame, so typing stays smooth: with a million labels, a search takes about 0.5 ms when few match and 5.5 ms when nearly all do. Uppercase and lowercase only match each other for A to Z.

## Menus and overlays

Draw these in a stack that fills the window, from state your app keeps:

- `dialog`, `command_menu` and `toasts` go last.
- `click_away` goes first in that stack while a `select` or a `data_table` menu is open. It closes the menu on Escape or a click elsewhere.

Keep a `ToastState` and pass each `ToastEvent` to its `update`. Send `.Show(Toast { tone: .Success, title: "Changes saved" })` for a new toast. It goes away after five seconds. Set `lasts_ms` to change that, or to `.None` to keep it until someone dismisses it, and `corner` to show it elsewhere. Add an `action` for a button like Undo or Restart, which sends `.Act` with its name. Three are visible in each corner. While the pointer is over them, all of them spread out and their time stops.

`command_shortcut` opens the command menu on ⌘K, or Ctrl+K on Linux and Windows. Pass each `CommandEvent` to `CommandState.update`, which returns the command to run.

Dialogs and the command menu blur the page behind them. For your own floating surfaces, add `backdrop-blur` and a translucent background, like `bg-popover/90 backdrop-blur`. Only the page is blurred, not a dialog, so menus over a dialog are solid. It works on boxes with `overlay: true`, on macOS and Linux. On Windows, the background is opaque instead.

`menu` opens from a button or at the pointer. Describe it with a function that returns `MenuItem`s, each with the message it sends, and keep one `MenuState` for all menus of a window:

```blood
.OpenEdit(rect) => s.menu.open_under(rect)
.Photos(.Menu { x, y, .. }) => s.menu.open_at(x, y)
.Menu(event) => s.menu.update(event, menu_items(s), mut cmds)
```

`menu_button` sends the place of its button for `open_under`. Draw `menu` last, in a stack that fills the window. For a bar of menus, draw `menu_bar` in the page and `menu_bar_menu` last.

`dialog_with` takes a width and a height, for dialogs larger than a question.

## Timelines and keyframes

`time_ruler`, `keyframe_timeline` and `graph_editor` go below each other with one `TimelineSpace`, which says which times are in view. Times are whole ticks of any length, `scrolled` and `zoomed` move the view, and `within` keeps it in the content. All three only report what people do, as actions with times from before the drag. The app rounds them to frames, snaps them, and adds an undo step for one that `is_final`.

`time_ruler` counts in timecode, frames or seconds for any rate, such as 30000 in 1001 with drop-frame. It has a playhead, a range with handles, markers, and bars for parts that are ready to play:

```blood
bloodyui.time_ruler(mut v, t, "ruler", s.space, bloodyui.TimeRulerOptions { frames: 24, playhead: .Some(s.playhead) }, s.ruler) { event => .Ruler(event) }

.Ruler(event) => if s.ruler.update(event) is .Some(.Scrub { at, .. }) { s.playhead = at }
```

`keyframe_timeline` draws rows with a bar, with keyframes, or with both. A drag moves a bar, its edges or keyframes, and one that starts elsewhere draws a box. Pass only the rows in view. `KeyMark` sets the shape of each side of a keyframe. The names of the rows are up to the app. For a row with sound, fill in a `KeyframeWave` with one column for each point in view.

`graph_editor` shows curves of values over time, with keyframes and their handles. Make the curves with `graph_points`, which takes a function from a time to a value and leaves out what is straight. `GraphSpace.showing` fits values into the view.

## Scrolling

`scroll_area` adds a scrollbar that floats over the content, and fades the content out at an edge that hides more of it. The fade takes its color from the nearest background around the area. `scroll_target` brings one part of it into view.

## Sidebar

`sidebar_layout` puts a sidebar next to your content. Drag its edge to resize it, and click the edge to collapse it. A drag snaps to the default width, to the width of the icons, or out of view. A hidden sidebar floats over the content while the pointer is at the edge.

Keep a `SidebarState` and pass each `SidebarEvent` to its `update`:

- `collapses_to` is `.Icons` or `.Hidden`, for what `.Toggle` does. `sidebar_shortcut` sends that on ⌘B, or Ctrl+B on Linux and Windows.
- `is_floating` makes it a card with space around it.
- `min_width`, `max_width` and `snap_width` control the drag.

Fill it with `sidebar_search`, `sidebar_scroll`, `sidebar_group` and `sidebar_item`. They get the `SidebarLook` that fades their labels when only the icons fit.

## Split

`split` puts a pane on the left, right, top or bottom of its content. Drag the edge between them to resize the pane, and click the edge to collapse it or bring it back. The arrow keys move a focused edge. For panes on several sides, draw another `split` in the content of the first.

Keep a `PaneState` for each pane and pass each `PaneEvent` to its `update`. `min_size`, `max_size` and `snap_size` control the drag. Send `.Toggle` to collapse a pane from a button or shortcut.

## File browser

`file_browser` shows folders that your app reads. `FileBrowserState.update` returns what to do next: read a folder, make one, or take the picked paths.

```blood
.Files { event, browser } => match s.files.update(move event, options(), browser, mut cmds) {
    .Some(.Go(path)) => s.files.show(path, read_folder(path), options())
    .Some(.NewFolder { parent, name }) => { make_folder(parent, name); s.files.show(parent, read_folder(parent), options()) }
    .Some(.Pick(paths)) => s.photos = paths.clone()
    .Some(.Cancel) => s.has_files = false
    .None => ()
}
```

Read a slow folder in the background and call `show` when it is there; until then, the browser shows that it is loading. Call `fail` with a message when it can't be read. `mode` switches between opening files, picking a folder and saving, and `extensions` hides other files. It fills its parent, so put it in a `dialog_with` that has a height and `has_padding: false`.

## Toolbars

`segmented` is a choice between a few things, with text, icons or both. `toolbar_button` is an icon with a tooltip. Set `is_pressed` for one that switches something on, and `shortcut` to show its keys in the tooltip.

## Tree

`tree` shows folders or collections, and draws only the rows in view. Pass all of its `TreeItem`s in the order they show when everything is open, with a `depth` for each. Keep a `TreeState` and pass each `TreeEvent` to its `update` with the same items. With `is_multiple`, Shift, Ctrl and Command select several items. `TreeState.moving` says which ones move in a drop.

The app owns the items, so it applies `Renamed` and `Dropped` itself. Set `can_rename`, `can_drag` and `can_drop` on the items that allow it. F2 or `start_rename` edits a name in place.

When something else is dragged over the tree, such as photos, `item_at` returns the item under a point in the window. Set `drop_target` to light it up.

## Layer list

`layer_list` shows the layers of a document, and draws only the rows in view, so hundreds of them stay quick. Pass its `LayerItem`s from front to back, with a group before what is in it and a `depth` for each. Set `is_compact` for low rows without thumbnails. Keep a `LayerListState` and pass each `LayerEvent` to its `update`, which returns whether the selection changed. `layer_thumbnail` and `name_field` are its parts, for lists of your own.

The app owns the layers, so it applies `SetVisible`, `Solo`, `Renamed` and `Moved` itself. `Moved` has the layers and a `LayerPlace`: the group they go to, and the item that comes right after them.

```blood
.Moved { ids, place } => s.document.move_layers(ids, place.parent, place.before)
```

`PickContent` and `PickMask` tell which thumbnail of a layer was clicked. Its content or its mask gets an outline, as in `is_mask_active`. Thumbnails are images from `ui.Window.upload_image` in the shape of `LayerListOptions.thumbnail`, over a checkerboard. For pictures that are dragged in from elsewhere, `place_at` returns where a point in the window is.

## Photo grid

`photo_grid` fills its parent with square cells and draws only those in view, so it stays quick with tens of thousands of them. Set `is_strip` in `PhotoGridOptions` for a single row that scrolls sideways. Your function draws each cell, and the grid draws the selection:

```blood
bloodyui.photo_grid(mut v, t, "photos", s.photos.len(), OPTIONS, s.grid, { mut v, move cell =>
    v.describe_label(s.photos[cell.index].name)
    draw_thumbnail(mut v, s.photos[cell.index], cell.size)
}) { event => .Grid(event) }
```

Keep a `PhotoGridState` and pass each `PhotoGridEvent` to its `update` with the same count and options. It returns whether the selection changed. Match on `Open`, `Menu` and the `Drag` events for what your app does with photos.

`visible` returns the photos worth loading. `select` replaces the selection, for apps that keep it themselves, and `scroll_to` shows a photo.

## Image viewer

`image_viewer` fills its parent with a picture. The wheel zooms at the pointer, a drag moves the picture, and a double-click switches between all of it and its pixels. Keep an `ImageViewerState` and pass each `ViewerEvent` to its `update` with the same options. In a panel that scrolls, set `ignores_wheel`: the wheel then scrolls the panel, and zooms only with Ctrl or ⌘.

A picture can consist of several uploaded images, each with the `area` it covers in pixels of the picture. Draw a small version of all of it first and sharp parts on top. `visible_part` and `ratio` tell which parts, and how sharp. Set `device_scale` to `pixels_per_point(window)`, so that 1:1 is exact on every display.

For tools, set `has_tool`. The left button then sends `Pointer` events in pixels of the picture, and Space or the middle button moves it. Draw the tool in the `overlay` function, where `ViewerSpace.to_view` places a pixel of the picture. Whatever takes a click there gets it before the viewer. `cursor` picks how the pointer looks, such as `.Some(.Crosshair)`, or `.Some(.Hidden)` for a brush whose outline your app draws. X11 only has near looks for most of them.

For an editor, set `is_free`. The picture can then go anywhere, as long as a strip of it stays in view, and get smaller than in `Fit`. `space_now` returns the `ViewerSpace` of the last frame, to convert points while your app handles events.

## Histogram, curves and colors

`histogram` draws the tones of a picture. Make its `HistogramBins` once per picture with `HistogramBins.of`, not in every frame. It reports where the pointer is, drags as a share of its width, and clicks on the buttons for clipped tones.

`curve_editor` edits points between 0 and 1. Your app passes the heights of the curve, because only it knows how it connects the points; `curve_samples` makes a smooth one. Click to add a point, and double-click it or drag it out to remove it. With `splits`, handles below the curve divide it into regions. Turn `has_diagonal` off where a flat curve changes nothing, such as for hues.

`color_wheel` picks a hue and a saturation, or only a hue with `is_hue_only`. Hold Shift to change only the saturation, and Ctrl or ⌘ for only the hue. A double-click resets it.

`color_picker` is a panel for any color. Open it from a `color_swatch` with `s.picker.open_under(rect, rgb)`, and draw it last, in a stack that fills the window. Its colors are numbers like `0x3366FF`. With `has_eyedropper`, it has a button that sends `Eyedropper` and hides the panel. Pick a color in your app and pass it to `picked`, which shows the panel again.

A curve, a wheel and a picker return a change with `is_final`, which is false during a drag. Add an undo step when it is true.

## Ratings and labels

`rating` shows up to five stars, and `color_dots` a choice of colors. Clicking what is already picked takes it away: `rating` sends 0, and `color_dots` sends `None`.

## Collapsible

`collapsible` shows or hides content below a title. Your app keeps whether it is open, and flips that on the message it sends. To let only one of a list open at a time, keep the index of the open one instead.

For a button or title of your own, draw the content in an `expandable`. It can have any height, and slides open and closed when the app runs with `bloodyui.run`.

## Code

`code_block` shows Blood code with colors and line numbers under a title that opens and closes it, next to a button that copies all of it. Keep a `CodeBlockState` and pass each `CodeBlockEvent` to its `update`. The colors are the `code_` fields of `Theme`. For the code alone, use `code_lines`.

`copy_button` copies any text, and needs a `CopyState`. Copying, and wrapping long lines, only works in windows that run with `bloodyui.run`.

All lines are drawn, not just those in view, so this is for examples and not for whole files. People can't select part of the code yet.

## Window blur

`window_blur` shows the blurred desktop behind a large surface, such as a sidebar, a navbar or the whole page. Draw it first in a stack that fills the surface, with a color and how much that covers the desktop:

```blood
v.stack("navbar", navbar) { mut v =>
    window_blur(mut v, t.background, 0.8)
    v.row("content", content) { mut v => ... }
}
```

For a sidebar, set `opacity` in `SidebarState`. Keep the surface's own background, which shows where the system can't blur. The app has to run with `bloodyui.run`, which blurs up to 16 surfaces per window on:

- macOS, with the material of sidebars.
- Windows 11 22H2 and later, with Mica, which shows the wallpaper and not the windows behind.
- Wayland, if the compositor supports `ext-background-effect-v1`.
- X11, if KWin is the window manager and announces its blur effect when the window opens.

Only Wayland is tested so far. On X11, the see-through window is tested, but not with KWin.

## Data tables

`data_table` sorts, filters, selects, pages and expands rows, picks columns, and reorders rows and columns by dragging or with Alt and the arrow keys. Only the rows in view are drawn, so its frame time doesn't grow with the number of rows. With `can_resize_columns`, people drag the edges between titles, and a double-click there goes back to the first widths.

Keep a `TableState` and pass each `TableEvent` to its `update`:

```blood
let columns: Vec<bloodyui.TableColumn> = [
    bloodyui.TableColumn { title: "Customer", weight: 2.0, filter: .Text }
    bloodyui.TableColumn { title: "Amount", is_right: true, filter: .Range }
]
let options = bloodyui.TableOptions { height: 480.0, can_select: true, can_move_rows: true }
let invoices = bloodyui.TableState.new(move columns, move options, rows.len(), value)
```

- `value(row, column)` returns the `TableValue` to sort and filter by. Call `set_rows` when your data changes.
- `data_table` takes one function that draws a cell, and one that draws the content under an expanded row. A cell can hold any component.
- To show images, upload them with `ui.Window.upload_image` and draw them with `image` or `picture_avatar`. `round_corners` rounds their pixels first.

`gallery/invoices.blood` is a complete example with 10,000 rows.

## Browsers

The files in `web` run an app in a browser, with WebGPU, or with WebGL2 where that is missing. `gallery/web.blood` shows the two functions the app has to export, and `www/public/gallery.js` how a page starts it:

```js
import { start } from '/web/host.js'

await start(element, { wasm: '/app.wasm', name: 'app', fonts: { sans: 'Inter', mono: 'Geist Mono' } })
```

- The page has to declare both fonts with `@font-face`.
- `start` returns `null` in a browser with neither API.
- In an element narrower than `minWidth`, the app is drawn smaller.
- `window_blur` shows its surface's own background.

It is tested in Chromium, and only briefly in Firefox. Safari, input methods and screen readers are untested.

The WebGL2 shaders are translated from the `.wgsl` files. After you change one, run `nix run .#shaders`, or `web/translate.sh` with [`naga`](https://github.com/gfx-rs/wgpu/tree/trunk/naga-cli) installed.

## Fonts

Text uses the system's sans-serif font. The Nix package and shell use Inter and Geist Mono on Linux.

## Develop with Nix

Run `nix develop`, or `direnv allow` if you use direnv. The shell has Blood, Clang and the native libraries that `ui` needs.

| Command | Does |
| --- | --- |
| `nix run .#dev` | Opens the gallery and reopens it when a save changes it |
| `nix run` | Opens the gallery |
| `nix flake check` | Checks, tests, lints and builds everything in a sandbox |
| `nix fmt` | Formats the Nix files |
| `nix run .#site` | Serves the website |
| `nix run .#deploy` | Publishes the website to Cloudflare |

`nix run .#dev -- --page "Radio group" --light` opens a page in the light theme.

On Linux, opening a window needs a Vulkan driver.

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

`blood run gallery.shot.main -- shot.png --page "Slider rows" --light` saves a picture of a page without opening a window. `gallery/shot.blood` lists what else it takes, such as `--move 300,200` to show a hover.

`www/build.sh` builds the website into `www/dist`. It needs `wasm-ld`, which comes with LLVM.

After you change a file in `gallery/samples`, run `blood run gallery.samples.main` from the root of the checkout. It copies the examples into the gallery, and a test fails until you do.

## Release a version

Versions follow [Semantic Versioning](https://semver.org). A new version of Blood is a breaking change, because apps have to move to it too.

1. Move the notes under `Unreleased` in `CHANGELOG.md` to the new version, and update the links at the end.
2. Set the version in `lib/package.blood`, `gallery/package.blood` and `www/public/index.html`.
3. Run `nix flake check`, commit, and push a tag such as `v1.0.0`.

Add notes to `Unreleased` with each change that matters to people who use the library.

## Update Blood

1. Change `toolchain` in `workspace.blood`, and the version in this file and in `www/public/index.html`.
2. Run `nix flake update blood-nix` if you use Nix.
3. Run `blood pkg update`, then `blood rewrite --to X.Y.Z` to preview the migration. Add `--apply` to write it.

## License

Copyright © 2026 hackrlabs inc.

BloodyUI is free software under the [GNU General Public License](LICENSE), version 3 or, at your option, any later version. It comes without any warranty. The icons have [their own license](lib/licenses/lucide.txt).
