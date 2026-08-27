# Update Team Builder for Morimens 2.6.0

## Goals

- Sync the project to SKeyDB commit `3b6685364d7d21ba564ada281e0f9a28c64eef6a` and data version `compiled-sha256-d21b08570c96a44e`.
- Add Caraboo, Honeyed Deceit, Serene Truth, Soul Synchronization, and That Which is No Lie with complete English and Simplified Chinese coverage.
- Preserve the intended recommended-team rosters after the 2.6.0 lineup-token shift.
- Keep the existing public schemas, TypeScript interfaces, browser storage, and compatibility-only posse behavior unchanged.

## Checklist

- [ ] Run the additive SKeyDB updater and regenerate catalog and referenced assets.
- [ ] Confirm 60 awakeners, 143 wheels, 21 covenants, and 62 posses, including 54 selectable posses.
- [ ] Add translations for the five new builder entities and refresh all stale Chinese fields.
- [ ] Recompute translation source hashes and require zero stale or missing name/description fields.
- [ ] Replace all six recommendation codes while preserving their entity-ID rosters and metadata.
- [ ] Refresh token-dependent unit tests, end-to-end fixtures, and share-code documentation.
- [ ] Add a regression assertion for every recommendation's intended awakener roster.
- [ ] Verify new entity selection, search, artwork, and share-code round trips in both languages.
- [ ] Run `pnpm data:prepare`, `pnpm verify`, and `pnpm test:e2e`.

## Compatibility Decisions

- Existing saved teams remain compatible because they persist entity IDs rather than lineup tokens.
- Legacy share-code decoding will not be added because the wire format has no version marker and old tokens can decode to valid but incorrect entities.
- Local-only realm icons and the game icon must be retained by using the additive updater rather than replacing asset directories wholesale.
