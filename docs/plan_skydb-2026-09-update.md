# Update Team Builder from SKeyDB (September 2026)

## Goals

- Sync the live team builder with the latest SKeyDB `main` snapshot (initially `62c946128ebcf62955154b0762c36a53c0ae7598`).
- Preserve complete English and Simplified Chinese coverage, current recommendations, and working artwork.
- Verify the update locally and publish it through the existing GitHub Pages workflow.

## Checklist

- [x] Run the additive SKeyDB updater and inspect catalog, tokens, and asset changes.
- [x] Add or refresh Chinese overlays for every changed builder entity, with current source hashes.
- [x] Re-encode recommendations and documented share codes against the new token map; protect roster identities in tests.
- [x] Regenerate data and validate coverage, assets, unit tests, build, and desktop/mobile browser tests.
- [ ] Commit and push the verified change to `master`; confirm GitHub Pages deployment and the live site.
