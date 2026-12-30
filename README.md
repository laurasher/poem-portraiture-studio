# poem-portraiture-studio

Run `npm start` and open <http://localhost:4173> in a modern browser.

Paste a corpus in **Text & embedding** and create an embedding before composing.
The studio builds a two-dimensional projection of word co-occurrences locally,
using up to 180 unique words. Select a word on the canvas, in the pairings list,
or on the embedding map to choose its shape and edit its appearance. Shift-click
to select multiple shapes, or use **Select all**. Randomize pairings to try a new
combination.

Use the arrows on the side panels to collapse them, and the arrows at the
edges of the composition to reopen them. On narrow screens, the panels open
over the composition one at a time.

Upload simple SVG shapes in **Shape library**. Unsupported SVG features are
removed on import; shapes and the current composition are stored in the browser's
local storage. Export produces a transparent SVG or 1600 × 1200 PNG without the
editor labels and guides.

Create folders in the shape library, assign shapes to them, and choose a folder
before randomizing pairings. Built-in and uploaded shapes can be removed. Use
**Hide words** or **Show words** above the composition to toggle its labels.