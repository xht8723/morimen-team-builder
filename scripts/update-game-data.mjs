import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFile, cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const compiler = fileURLToPath(new URL("./prepare-game-data.mjs", import.meta.url));
const root = process.cwd();
const fields = { awakeners: 4, wheels: 8, covenants: 4, posses: 1 };
const artwork = ["awk-cards", "awk-portraits", "covenants", "posse", "wheels"];

async function json(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

async function copy(source, destination) {
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(source, destination);
}

function prepare(directory) {
  execFileSync(process.execPath, [compiler, "--root", directory], { stdio: "inherit" });
  return json(path.join(directory, "src/generated/game-data.json"));
}

// Stage just the builder inputs. Never execute code or follow links from the upstream tree.
async function stage(upstream, candidate) {
  const data = path.join(candidate, "data");
  const source = path.join(upstream, "src/data/public-v3");
  const files = new Set();

  async function regularFile(file) {
    assert.equal(await realpath(file), file, `Unexpected link in SKeyDB: ${file}`);
    return file;
  }

  async function stageFile(from, to) {
    await copy(await regularFile(path.join(source, from)), path.join(data, to));
    files.add(to);
  }

  await stageFile("manifest.json", "meta/manifest.json");
  const manifest = await json(path.join(data, "meta/manifest.json"));
  assert.equal(manifest.schemaVersion, 3, "Expected a public-v3 manifest");
  for (const index of ["assets.json", "builder-catalog.json"]) {
    const key = `indexes/${index}`;
    await stageFile(key, `meta/${index}`);
    const bytes = await readFile(path.join(data, "meta", index));
    assert.equal(bytes.length, manifest.files[key]?.bytes, `Invalid size for ${key}`);
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      manifest.files[key].sha256,
      `Invalid hash for ${key}`,
    );
  }

  for (const file of Object.keys(manifest.files)) {
    if (!Object.keys(fields).some((scope) => file.startsWith(`records/${scope}/`))) continue;
    assert.match(file, /^records\/[a-z]+\/[a-z]+-\d+\.json$/u, "Invalid SKeyDB record path");
    await stageFile(file, file);
  }
  for (const directory of artwork) {
    const from = await regularFile(path.join(upstream, "src/assets", directory));
    await cp(from, path.join(data, "assets", directory), {
      recursive: true,
      filter: async (file) => {
        await regularFile(file);
        return !path.extname(file) || file.endsWith(".webp");
      },
    });
  }

  // The app's branding, translations and editorial content are maintained in this repo.
  for (const icon of ["aequor", "caro", "chaos", "ultra"]) {
    const file = `assets/ui/realm-icon-${icon}.png`;
    await copy(path.join(root, "data", file), path.join(data, file));
  }
  for (const file of ["assets/icons/game_icon.jpg", "recommended-teams.json"]) {
    await copy(path.join(root, "data", file), path.join(data, file));
  }
  await cp(
    path.join(root, "translations/entities"),
    path.join(candidate, "translations/entities"),
    { recursive: true },
  );
  return files;
}

function checkCompatibility(current, next) {
  assert.match(next.source.gameDataVersion, /^\d+(?:\.\d+){1,3}$/u, "Unexpected game version");
  const version = (value) => value.split(".").map(Number);
  // Older SKeyDB snapshots used build hashes in place of version numbers.
  const before = /^compiled-sha256-[a-f0-9]+$/u.test(current.source.gameDataVersion)
    ? []
    : version(current.source.gameDataVersion);
  const after = version(next.source.gameDataVersion);
  for (let index = 0; index < Math.max(before.length, after.length); index++) {
    const change = (after[index] ?? 0) - (before[index] ?? 0);
    assert(change >= 0, "Refusing a game data downgrade");
    if (change > 0) break;
  }
  assert(
    Date.parse(next.source.generatedAt) >= Date.parse(current.source.generatedAt),
    "Refusing an older snapshot",
  );

  for (const scope of Object.keys(fields)) {
    const byId = new Map(next.entities[scope].map((entity) => [entity.id, entity]));
    for (const entity of current.entities[scope]) {
      const replacement = byId.get(entity.id);
      assert(
        replacement && (!entity.selectable || replacement.selectable),
        `Removed selection ${entity.id}`,
      );
      if (entity.lineupToken) assert(replacement.lineupToken, `Lost token for ${entity.id}`);
      if (scope === "awakeners")
        assert.equal(replacement.realm, entity.realm, `Realm changed for ${entity.id}`);
    }
    for (const entity of next.entities[scope]) {
      assert.match(entity.id, /^[a-z]+-\d+$/u);
      assert(!entity.selectable || entity.lineupToken, `Missing token for ${entity.id}`);
    }
  }
}

// The compiler guarantees prefix-free tokens within each scope. Decode with the old
// dictionary before looking up the new token, even if the old code still parses.
function migrateCode(code, current, next) {
  assert.match(code, /^@@[a-zA-Z0-9]+@@$/u, "Invalid recommended team code");
  let payload = code.slice(2, -2);
  let output = "";
  for (const [scope, count] of Object.entries(fields)) {
    for (let index = 0; index < count; index++) {
      if (payload.startsWith("a")) {
        output += "a";
        payload = payload.slice(1);
        continue;
      }
      const old = current.entities[scope].find(
        (item) => item.lineupToken && payload.startsWith(item.lineupToken),
      );
      assert(old, `Unknown ${scope} token in ${code}`);
      const token = next.entities[scope].find((item) => item.id === old.id)?.lineupToken;
      assert(token, `Cannot migrate ${old.id}`);
      output += token;
      payload = payload.slice(old.lineupToken.length);
    }
  }
  assert.equal(payload, "", `Trailing data in ${code}`);
  return `@@${output}@@`;
}

async function update(upstream, candidate) {
  const files = await stage(upstream, candidate);
  const current = await prepare(root);
  const next = await prepare(candidate);
  checkCompatibility(current, next);

  const recommendations = await json(path.join(root, "data/recommended-teams.json"));
  let migrated = 0;
  for (const team of recommendations.teams) {
    const code = migrateCode(team.code.trim(), current, next);
    if (code !== team.code) {
      team.code = code;
      migrated++;
    }
  }

  const translations = await json(path.join(candidate, "src/generated/entity-translations.json"));
  const fallback = [];
  for (const [scope, entities] of Object.entries(next.entities)) {
    for (const entity of entities) {
      const localized = translations.locales["zh-CN"][scope][entity.id];
      for (const field of ["name", "description"]) {
        if (!localized?.[field]) fallback.push(`${entity.id}.${field}`);
      }
      for (const url of Object.values(entity.assets)) {
        const asset = url.slice("./generated-assets/".length);
        assert(artwork.includes(asset.split("/")[0]), `Unexpected artwork: ${url}`);
        files.add(`assets/${asset}`);
      }
    }
  }

  for (const file of files) {
    if (!file.startsWith("assets/")) continue;
    const bytes = await readFile(path.join(candidate, "data", file));
    assert(
      bytes.toString("ascii", 0, 4) === "RIFF" &&
        bytes.toString("ascii", 8, 12) === "WEBP" &&
        bytes.readUInt32LE(4) + 8 === bytes.length,
      `Invalid WebP: ${file}`,
    );
  }

  for (const file of files) {
    await copy(path.join(candidate, "data", file), path.join(root, "data", file));
  }
  if (migrated) {
    await writeFile(
      path.join(root, "data/recommended-teams.json"),
      `${JSON.stringify(recommendations, null, 2)}\n`,
    );
  }
  // Confirm the repository builds the same catalog, including optional artwork.
  assert.deepEqual(await prepare(root), next, "Staged catalog does not match the local build");

  const report = [
    `Morimens ${current.source.gameDataVersion} → ${next.source.gameDataVersion}`,
    `Re-encoded ${migrated} recommended teams.`,
    `Fields using English in Simplified Chinese (${fallback.length}): ${fallback.join(", ") || "none"}.`,
  ].join("\n\n");
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) {
    await writeFile(process.env.GITHUB_STEP_SUMMARY, `${report}\n`, { flag: "a" });
  }
}

assert(process.argv[2], "Usage: node scripts/update-game-data.mjs <SKeyDB checkout>");
const source = await realpath(process.argv[2]);
const candidate = await mkdtemp(path.join(tmpdir(), "morimens-update-"));
try {
  await update(source, candidate);
} finally {
  await rm(candidate, { recursive: true, force: true });
}
