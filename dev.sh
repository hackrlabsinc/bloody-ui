# Opens the gallery from this checkout, and reopens it after each save that builds.
# Arguments go to the gallery. Ctrl+C stops it.

if [ ! -f workspace.blood ]; then
	echo "Run this from the root of the bloodyui checkout." >&2
	exit 1
fi

if [ -z "${BLOODYUI_DEV_SHELL:-}" ]; then
	export BLOODYUI_DEV_SHELL=1
	exec nix develop --command "$0" "$@"
fi

gallery=.blood/dev/gallery
app=
mkdir -p "$(dirname "$gallery")"

close_gallery() {
	if [ -n "$app" ]; then
		kill "$app" 2>/dev/null || true
		wait "$app" 2>/dev/null || true
		app=
	fi
}

# A failed build prints its errors and leaves the last good window open. So does a build that
# changes nothing, such as after an edit to a test.
rebuild() {
	if blood build --dev gallery.main -o "$gallery.next"; then
		if [ -n "$app" ] && kill -0 "$app" 2>/dev/null && cmp -s "$gallery.next" "$gallery"; then
			return
		fi
		close_gallery
		mv "$gallery.next" "$gallery"
		"$gallery" "$@" &
		app=$!
	fi
}

# Start watching before the first build, so edits made during it count.
exec 3< <(
	exec fswatch --recursive --one-per-batch --latency 0.2 --extended \
		--event Created --event Updated --event Removed --event Renamed --event MovedTo \
		--exclude '.*' --include '\.(blood|c|h|m)$' lib gallery
)
watcher=$!

trap 'close_gallery; kill "$watcher" 2>/dev/null || true' EXIT
trap 'exit 0' INT TERM

rebuild "$@"
while read -r _ <&3; do
	# Saves that arrive during a build queue up here. Wait for a pause, then build once for them all.
	while read -r -t 0.3 _ <&3; do :; done
	rebuild "$@"
done
