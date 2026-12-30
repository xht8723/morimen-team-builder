# Automatic Morimens updates

[Update Morimens game data](https://github.com/xht8723/morimen-team-builder/actions/workflows/update-data.yml) checks [SKeyDB on main](https://github.com/dansa/SKeyDB/tree/main/src/data/public-v3) every three UTC days. A small daily job at 06:23 UTC counts days since the Unix epoch. It fetches data only when that count is divisible by three. This keeps the interval steady across month and year boundaries. **Run workflow** on `master` checks immediately without changing the schedule.

The public repository uses [free standard GitHub-hosted runners](https://docs.github.com/en/billing/concepts/product-billing/github-actions) and the built-in `GITHUB_TOKEN`. GitHub can delay scheduled jobs and [disables schedules after 60 days without repository activity](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). In that case, open the updater in Actions and select **Enable workflow**.

## What gets published

1. The updater reads a single upstream commit. It stages the public-v3 manifest, asset and builder indexes, the four builder record groups and referenced WebP images. It keeps local translations, branding and recommendation text.
2. The compiler checks record hashes, schemas, assets and share tokens. The updater checks index hashes and stops on downgrades, lost IDs, newly unselectable items, missing required tokens or changed awakener realms. Existing browser saves use stable IDs.
3. It decodes each recommendation using the previous token dictionary and writes the equivalent code for the same IDs. The tests independently check the six shipped loadouts. Player-supplied codes from other patches have no version tag and can still refer to different items.
4. The workflow summary lists any names or descriptions shown in English in the Chinese interface. Each field uses its current translation when its source hash matches. New or changed fields use English until the corresponding overlay in `translations/entities/zh-CN` is updated.
5. Unchanged data ends the run with no commit. Changed data must pass `pnpm verify` and the desktop and mobile Playwright tests before the bot pushes to `master`. A conflicting push stops the update. The bot explicitly starts [Verify and deploy GitHub Pages](https://github.com/xht8723/morimen-team-builder/actions/workflows/pages.yml) because [bot pushes do not trigger a push workflow](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow). Pages verifies the committed version again before deployment.

## Recovery

- If snapshot validation or tests fail, inspect the failed step and the upstream commit linked in the run summary. The published catalog stays in place. Fix the incompatible data or code, then run the updater again.
- If the data commit succeeded but deployment failed, rerun the failed deployment job or run the Pages workflow on `master`. An unchanged catalog skips publishing.
- To reproduce an update, use a clean disposable checkout of this repository and a separate checkout of the SKeyDB revision shown in the run. From the builder root, run `node scripts/update-game-data.mjs <path-to-SKeyDB>`, then `pnpm verify` and `pnpm test:e2e:run` with Chromium installed. The script writes local data files and regenerates the catalog. It does not commit or push.
