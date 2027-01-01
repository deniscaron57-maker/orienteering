# Orienteering

A phone app for practising map and compass navigation. It works with no signal once it has been opened online.

- **Pace counter:** beeps when you are 100 m from your start in a straight line, then averages your left steps for flat, trail, bush and uphill.
- **Find the spot:** plan a course on the map, find each spot with a paper map and compass, then check how far off you were.

Training only. Walks and courses are saved only on the phone.

## Files

- `index.html`: page, styles and the pace counter
- `spot.js`: Find the spot
- `sw.js`: offline copy. Change the version in `V` whenever any file changes, or phones keep the old one.
- `maps/`: map sheets, placed by the UTM zone 20 (NAD83 CSRS) positions in `spot.js`
- `tests/`: run with Playwright, for example `node tests/spot.js /tmp` (the folder is for screenshots)

Map: Province of Nova Scotia. Trails: © OpenStreetMap contributors.
