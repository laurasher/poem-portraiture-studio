# poem-portraiture-studio

Run `npm start` and open <http://localhost:4173> in a modern browser.

Paste a corpus in **Text & embedding** and create an embedding before composing.
Choose local PPMI co-occurrence vectors or a small Word2Vec-style skip-gram
trainer, then project the result with PCA or t-SNE. Set the context window and
maximum vocabulary (up to 180 words). By default, training uses only your
corpus; switch that option off to add supplemental training text. No pretrained
model or external data is downloaded. The selected model, decomposition, and
training settings are shown above the composition and saved with the workspace.

Select a word on the canvas, in the pairings list, or on the embedding map to
choose its shape and edit its appearance. Shift-click to select multiple shapes,
or use **Select all**. Use the canvas zoom controls or mouse wheel to zoom, drag
an empty area to pan, and reset the view with the reset button. Randomize
pairings to try a new combination, or randomize scale and rotation across the
whole composition from the properties panel.

Use the arrows on the side panels to collapse them, and the arrows at the
edges of the composition to reopen them. On narrow screens, the panels open
over the composition one at a time.

Upload simple SVG shapes in **Shape library**. Unsupported SVG features are
removed on import; shapes and the current composition are stored in the browser's
local storage. Export produces a transparent SVG or 1600 × 1200 PNG without the
editor labels and guides.

Use **Save workspace** in the header to explicitly save the current text,
embedding settings, composition, view, and shape library in this browser.

Create folders in the shape library, assign shapes to them, and choose a folder
before randomizing pairings. Built-in and uploaded shapes can be removed. Use
**Hide words** or **Show words** above the composition to toggle its labels.