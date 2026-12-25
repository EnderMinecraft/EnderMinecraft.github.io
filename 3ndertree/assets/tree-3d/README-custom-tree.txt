Custom 3D Tree Model Drop-In
============================

Drop your custom `.glb` (Draco or uncompressed) tree model here named:

  custom-tree.glb

Full path relative to index.html:

  ./assets/tree-3d/custom-tree.glb

What happens automatically:
- `tree3d.js` checks for `./assets/tree-3d/custom-tree.glb` with a HEAD request.
- If found, it hides the procedural Rainbow/Forest tree, centers the model on X/Z,
  seats its bottom at y = 0, and scales its height to match the star topper apex.
- Ornaments automatically snap to the custom model's actual mesh surface using a
  horizontal Three.js raycaster so decorations stay flush on your tree.
- If the file is missing, the procedural Rainbow/Forest tree stays active.

To use a different path or filename, edit `CUSTOM_TREE_MODEL_URL` at the top of `tree3d.js`.

Existing GLB props loaded in `tree3d.js`:
- `./assets/tree-3d/props/base-train.glb`
- `./assets/tree-3d/props/base-train-cars.glb`
- Draco decoder: `./assets/tree-3d/draco/`
