import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const compiler = path.resolve("scripts/prepare-game-data.mjs");
const temporaryRoots: string[] = [];

async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value), "utf8");
}

async function manifestMetadata(file: string) {
  const bytes = await readFile(file);
  return {
    bytes: bytes.byteLength,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

async function createFixture() {
  const root = await mkdtemp(path.join(tmpdir(), "morimens-data-"));
  temporaryRoots.push(root);
  const data = path.join(root, "data");
  const records = {
    awakeners: [
      {
        schemaVersion: 3,
        id: "awakener-1",
        kind: "awakener",
        name: "Awakener One",
        lineupToken: "A",
        realm: "CHAOS",
        rarity: "SSR",
        type: "DAMAGE",
      },
    ],
    wheels: [
      {
        schemaVersion: 3,
        id: "wheel-1",
        kind: "wheel",
        name: "Wheel One",
        lineupToken: "W",
        realm: "CHAOS",
        rarity: "SSR",
        mainstatKey: "CRIT_RATE",
      },
    ],
    covenants: [
      {
        schemaVersion: 3,
        id: "covenant-1",
        kind: "covenant",
        name: "Covenant One",
        lineupToken: "C",
      },
    ],
    posses: [
      {
        schemaVersion: 3,
        id: "posse-1",
        kind: "posse",
        name: "Posse One",
        lineupToken: "P",
        realm: "CHAOS",
      },
    ],
  };

  const manifestFiles: Record<string, object> = {};
  const assetEntities: Record<string, Record<string, string>> = {};
  const assets: Record<string, object> = {};
  const options: Record<string, string[]> = {};

  for (const [scope, scopeRecords] of Object.entries(records)) {
    options[scope] = [];
    for (const record of scopeRecords) {
      const recordFile = `records/${scope}/${record.id}.json`;
      options[scope].push(record.id);
      const recordPath = path.join(data, recordFile);
      await writeJson(recordPath, record);
      manifestFiles[recordFile] = await manifestMetadata(recordPath);

      const iconId = `${record.id}-icon`;
      const iconPath = `src/assets/icons/${record.id}.webp`;
      assetEntities[record.id] = { icon: iconId };
      assets[iconId] = {
        availability: { status: "available", path: iconPath },
      };
      await mkdir(path.join(data, "assets", "icons"), { recursive: true });
      await writeFile(path.join(data, "assets", "icons", `${record.id}.webp`), "fixture");

      if (record.kind === "posse") {
        const crystalId = `${record.id}-crystal`;
        const crystalPath = `src/assets/crystals/${record.id}.webp`;
        assetEntities[record.id].crystal = crystalId;
        assets[crystalId] = {
          availability: { status: "available", path: crystalPath },
        };
        await mkdir(path.join(data, "assets", "crystals"), { recursive: true });
        await writeFile(path.join(data, "assets", "crystals", `${record.id}.webp`), "fixture");
      }
    }
  }

  for (const realm of ["aequor", "caro", "chaos", "ultra"]) {
    const file = path.join(data, "assets", "ui", `realm-icon-${realm}.png`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "fixture");
  }
  for (const font of ["DroidSerif.woff2", "DroidSerif-Bold.woff2"]) {
    const file = path.join(data, "assets", "fonts", "droid-serif", font);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, "fixture");
  }
  const gameIcon = path.join(data, "assets", "icons", "game_icon.jpg");
  await mkdir(path.dirname(gameIcon), { recursive: true });
  await writeFile(gameIcon, "fixture");

  await writeJson(path.join(data, "meta", "manifest.json"), {
    schemaVersion: 3,
    gameDataVersion: "fixture-version",
    buildId: "fixture-build",
    generatedAt: "2026-07-30T00:00:00Z",
    files: manifestFiles,
  });
  await writeJson(path.join(data, "meta", "assets.json"), {
    schemaVersion: 3,
    entities: assetEntities,
    assets,
  });
  await writeJson(path.join(data, "meta", "builder-catalog.json"), {
    schemaVersion: 3,
    options,
  });
  await writeJson(path.join(data, "recommended-teams.json"), {
    schemaVersion: 1,
    teams: [],
  });
  return root;
}

function runCompiler(root: string) {
  return spawnSync(process.execPath, [compiler, "--root", root], {
    cwd: path.dirname(compiler),
    encoding: "utf8",
  });
}

function sourceHash(value: unknown) {
  return `sha256:${createHash("sha256").update(JSON.stringify(value)).digest("hex")}`;
}

function validRecommendation() {
  return {
    id: "code-recommendation",
    name: { en: "Code recommendation", "zh-CN": "代码推荐" },
    summary: { en: "Compiler fixture.", "zh-CN": "编译器测试。" },
    code: "  @@not-validated-at-build-time@@  ",
  };
}

afterEach(async () => {
  await Promise.all(
    temporaryRoots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  );
});

describe("data compiler", () => {
  it("converts 2.7 rich text and scaling arguments to readable tooltips", async () => {
    const root = await createFixture();
    const file = "records/posses/posse-1.json";
    const source = path.join(root, "data", file);
    const manifestFile = path.join(root, "data/meta/manifest.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    await writeJson(source, {
      ...JSON.parse(await readFile(source, "utf8")),
      descriptionTemplate:
        "<Italic:Draw [Arg1] {plural:[Arg1]|card|cards}>. Gain [Arg2] {plural:[Arg2]|stack|stacks} of {derived:derived.vivian.cauldron|Cauldron}. " +
        "Heal [Heal:Arg3] HP. +[Arg4] {STR}. {ordinal:3rd} {skill:skill.example|Skill}.",
      descriptionArgs: {
        Arg1: { kind: "fixed", value: "1" },
        Arg2: { kind: "scaling", values: ["1", "3"] },
        Arg3: { kind: "computed", baseFormula: "esotericResearchDepth" },
        Arg4: { kind: "computed", baseFormula: "fixed", baseValue: 25, suffix: "%" },
      },
    });
    manifest.files[file] = await manifestMetadata(source);
    await writeJson(manifestFile, manifest);
    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    const generated = JSON.parse(
      await readFile(path.join(root, "src/generated/game-data.json"), "utf8"),
    );
    expect(generated.entities.posses[0].description).toBe(
      "Draw 1 card. Gain 3 stacks of Cauldron. Heal X HP. +25% STR. 3rd Skill.",
    );
  });

  it("loads same-schema catalog additions while ignoring stale additive files", async () => {
    const root = await createFixture();
    const data = path.join(root, "data");
    const manifestFile = path.join(data, "meta", "manifest.json");
    const assetsFile = path.join(data, "meta", "assets.json");
    const catalogFile = path.join(data, "meta", "builder-catalog.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    const assets = JSON.parse(await readFile(assetsFile, "utf8"));
    const catalog = JSON.parse(await readFile(catalogFile, "utf8"));

    const added = {
      schemaVersion: 3,
      id: "awakener-2",
      kind: "awakener",
      name: "Awakener Two",
      lineupToken: "B",
      realm: "CARO",
      rarity: "SSR",
      type: "SUPPORT",
    };
    await writeJson(path.join(data, "records", "awakeners", "awakener-2.json"), added);
    manifest.files["records/awakeners/awakener-2.json"] = await manifestMetadata(
      path.join(data, "records", "awakeners", "awakener-2.json"),
    );
    catalog.options.awakeners.push("awakener-2");
    assets.entities["awakener-2"] = { icon: "awakener-2-icon" };
    assets.assets["awakener-2-icon"] = {
      availability: { status: "available", path: "src/assets/icons/awakener-2.webp" },
    };
    await writeFile(path.join(data, "assets", "icons", "awakener-2.webp"), "fixture");

    await writeJson(path.join(data, "records", "awakeners", "stale-local-record.json"), {
      ...added,
      id: "stale-local-record",
      name: "Stale",
      lineupToken: "Z",
    });
    await writeJson(manifestFile, manifest);
    await writeJson(assetsFile, assets);
    await writeJson(catalogFile, catalog);

    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    const generated = JSON.parse(
      await readFile(path.join(root, "src", "generated", "game-data.json"), "utf8"),
    );
    expect(generated.entities.awakeners.map((entity: { id: string }) => entity.id)).toEqual([
      "awakener-1",
      "awakener-2",
    ]);
  });

  it("fails clearly on schema drift and unavailable referenced assets", async () => {
    const schemaRoot = await createFixture();
    const schemaFile = path.join(schemaRoot, "data", "meta", "manifest.json");
    const manifest = JSON.parse(await readFile(schemaFile, "utf8"));
    manifest.schemaVersion = 4;
    await writeJson(schemaFile, manifest);
    expect(runCompiler(schemaRoot).stderr).toContain("Unsupported public data schema 4");

    const assetRoot = await createFixture();
    const assetFile = path.join(assetRoot, "data", "meta", "assets.json");
    const assetIndex = JSON.parse(await readFile(assetFile, "utf8"));
    assetIndex.assets["wheel-1-icon"].availability.status = "missing";
    await writeJson(assetFile, assetIndex);
    expect(runCompiler(assetRoot).stderr).toContain("Unavailable asset wheel-1-icon");
  });

  it("rejects category token prefix conflicts", async () => {
    const root = await createFixture();
    const data = path.join(root, "data");
    const manifestFile = path.join(data, "meta", "manifest.json");
    const assetsFile = path.join(data, "meta", "assets.json");
    const catalogFile = path.join(data, "meta", "builder-catalog.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    const assets = JSON.parse(await readFile(assetsFile, "utf8"));
    const catalog = JSON.parse(await readFile(catalogFile, "utf8"));

    await writeJson(path.join(data, "records", "wheels", "wheel-2.json"), {
      schemaVersion: 3,
      id: "wheel-2",
      kind: "wheel",
      name: "Wheel Two",
      lineupToken: "WX",
      realm: "CARO",
      rarity: "SSR",
      mainstatKey: "ATTACK",
    });
    manifest.files["records/wheels/wheel-2.json"] = await manifestMetadata(
      path.join(data, "records", "wheels", "wheel-2.json"),
    );
    catalog.options.wheels.push("wheel-2");
    assets.entities["wheel-2"] = { icon: "wheel-2-icon" };
    assets.assets["wheel-2-icon"] = {
      availability: { status: "available", path: "src/assets/icons/wheel-2.webp" },
    };
    await writeFile(path.join(data, "assets", "icons", "wheel-2.webp"), "fixture");
    await writeJson(manifestFile, manifest);
    await writeJson(assetsFile, assets);
    await writeJson(catalogFile, catalog);

    expect(runCompiler(root).stderr).toContain("wheels tokens are not prefix-safe: W, WX");
  });

  it("rejects reserved-empty-token prefixes and manifest checksum drift", async () => {
    const tokenRoot = await createFixture();
    const tokenRecord = path.join(tokenRoot, "data", "records", "awakeners", "awakener-1.json");
    const tokenManifestFile = path.join(tokenRoot, "data", "meta", "manifest.json");
    const tokenManifest = JSON.parse(await readFile(tokenManifestFile, "utf8"));
    const tokenValue = JSON.parse(await readFile(tokenRecord, "utf8"));
    tokenValue.lineupToken = "aX";
    await writeJson(tokenRecord, tokenValue);
    tokenManifest.files["records/awakeners/awakener-1.json"] = await manifestMetadata(tokenRecord);
    await writeJson(tokenManifestFile, tokenManifest);
    expect(runCompiler(tokenRoot).stderr).toContain(
      'awakeners token aX conflicts with reserved empty token "a"',
    );

    const checksumRoot = await createFixture();
    const checksumRecord = path.join(
      checksumRoot,
      "data",
      "records",
      "awakeners",
      "awakener-1.json",
    );
    const original = await readFile(checksumRecord, "utf8");
    await writeFile(checksumRecord, original.replace("Awakener One", "Awakener Uno"));
    expect(runCompiler(checksumRoot).stderr).toContain(
      "records/awakeners/awakener-1.json SHA-256 does not match manifest",
    );
  });

  it("emits schema v2 selectability and does not duplicate bundled fonts", async () => {
    const root = await createFixture();
    const data = path.join(root, "data");
    const recordFile = path.join(data, "records", "posses", "posse-compat.json");
    const manifestFile = path.join(data, "meta", "manifest.json");
    const assetsFile = path.join(data, "meta", "assets.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    const assets = JSON.parse(await readFile(assetsFile, "utf8"));
    await writeJson(recordFile, {
      schemaVersion: 3,
      id: "posse-compat",
      kind: "posse",
      name: "Historical Posse",
      lineupToken: null,
      realm: "CHAOS",
    });
    manifest.files["records/posses/posse-compat.json"] = await manifestMetadata(recordFile);
    assets.entities["posse-compat"] = {
      icon: "posse-compat-icon",
      crystal: "posse-compat-crystal",
    };
    assets.assets["posse-compat-icon"] = {
      availability: { status: "available", path: "src/assets/icons/posse-compat.webp" },
    };
    assets.assets["posse-compat-crystal"] = {
      availability: { status: "available", path: "src/assets/crystals/posse-compat.webp" },
    };
    await writeFile(path.join(data, "assets", "icons", "posse-compat.webp"), "fixture");
    await writeFile(path.join(data, "assets", "crystals", "posse-compat.webp"), "fixture");
    await writeJson(manifestFile, manifest);
    await writeJson(assetsFile, assets);

    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    const generated = JSON.parse(
      await readFile(path.join(root, "src", "generated", "game-data.json"), "utf8"),
    );
    expect(generated.schemaVersion).toBe(2);
    expect(generated.entities.posses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "posse-1", selectable: true }),
        expect.objectContaining({ id: "posse-compat", selectable: false }),
      ]),
    );
    await expect(
      readFile(
        path.join(root, "public", "generated-assets", "fonts", "droid-serif", "DroidSerif.woff2"),
      ),
    ).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("compiles current entity translations and falls back for stale fields", async () => {
    const root = await createFixture();
    const translationDirectory = path.join(root, "translations", "entities", "zh-CN", "awakeners");
    await writeJson(path.join(translationDirectory, "awakener-1.json"), {
      schemaVersion: 1,
      id: "awakener-1",
      kind: "awakener",
      fields: {
        name: {
          value: "唤醒者一号",
          sourceHash: sourceHash("Awakener One"),
          status: "reviewed",
        },
        description: {
          value: "过期的描述",
          sourceHash: sourceHash("Old description"),
          status: "machine",
        },
      },
    });
    await writeJson(path.join(translationDirectory, "removed-awakener.json"), {
      schemaVersion: 1,
      id: "removed-awakener",
      kind: "awakener",
      fields: {
        name: {
          value: "已移除",
          sourceHash: sourceHash("Removed"),
          status: "machine",
        },
      },
    });

    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toContain("description source changed; using English fallback");
    expect(result.stderr).toContain("entity is no longer authoritative; ignored");
    expect(result.stdout).toContain('"name":1');
    expect(result.stdout).toContain('"stale":1');

    const generated = JSON.parse(
      await readFile(path.join(root, "src", "generated", "entity-translations.json"), "utf8"),
    );
    expect(generated.locales["zh-CN"].awakeners).toEqual({
      "awakener-1": { name: "唤醒者一号" },
    });
  });

  it("rejects malformed or incorrectly scoped translation overlays", async () => {
    const root = await createFixture();
    await writeJson(
      path.join(root, "translations", "entities", "zh-CN", "awakeners", "awakener-1.json"),
      {
        schemaVersion: 1,
        id: "awakener-1",
        kind: "wheel",
        fields: {
          name: {
            value: "唤醒者一号",
            sourceHash: sourceHash("Awakener One"),
            status: "machine",
          },
        },
      },
    );

    const result = runCompiler(root);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("has unexpected kind wheel");
  });

  it("preserves recommendation metadata, trims codes, and accepts any team count", async () => {
    const root = await createFixture();
    const teams = Array.from({ length: 10 }, (_, index) => ({
      ...validRecommendation(),
      id: `recommendation-${String(index + 1)}`,
      code: `  @@code${String(index + 1)}@@  `,
    }));
    await writeJson(path.join(root, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams,
    });

    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    const generated = JSON.parse(
      await readFile(path.join(root, "src", "generated", "recommended-teams.json"), "utf8"),
    );
    expect(generated.teams).toHaveLength(10);
    expect(generated.teams[0]).toEqual({
      id: "recommendation-1",
      name: { en: "Code recommendation", "zh-CN": "代码推荐" },
      summary: { en: "Compiler fixture.", "zh-CN": "编译器测试。" },
      code: "@@code1@@",
    });
  });

  it("normalizes recommendation Markdown strings and line arrays", async () => {
    const root = await createFixture();
    await writeJson(path.join(root, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [
        {
          ...validRecommendation(),
          summary: {
            en: "First line.\r\n\r\nSecond line.",
            "zh-CN": ["### 核心思路", "", "- 第一项", "  - 子项"],
          },
        },
      ],
    });

    const result = runCompiler(root);
    expect(result.status, result.stderr).toBe(0);
    const generated = JSON.parse(
      await readFile(path.join(root, "src", "generated", "recommended-teams.json"), "utf8"),
    );
    expect(generated.teams[0].summary).toEqual({
      en: "First line.\n\nSecond line.",
      "zh-CN": "### 核心思路\n\n- 第一项\n  - 子项",
    });
  });

  it("rejects malformed recommendation structure and duplicate IDs", async () => {
    const malformedRoot = await createFixture();
    await writeJson(path.join(malformedRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [{ ...validRecommendation(), code: "first line\nsecond line" }],
    });
    expect(runCompiler(malformedRoot).stderr).toContain("code must be a single-line string");

    const metadataRoot = await createFixture();
    const missingLocale = validRecommendation();
    delete (missingLocale.name as { "zh-CN"?: string })["zh-CN"];
    await writeJson(path.join(metadataRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [missingLocale],
    });
    expect(runCompiler(metadataRoot).stderr).toContain("name.zh-CN is empty");

    const duplicateRoot = await createFixture();
    await writeJson(path.join(duplicateRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [validRecommendation(), validRecommendation()],
    });
    expect(runCompiler(duplicateRoot).stderr).toContain("id duplicates code-recommendation");
  });

  it("rejects invalid recommendation Markdown line arrays", async () => {
    const emptyRoot = await createFixture();
    await writeJson(path.join(emptyRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [{ ...validRecommendation(), summary: { en: [], "zh-CN": "有效内容" } }],
    });
    expect(runCompiler(emptyRoot).stderr).toContain("summary.en line array must not be empty");

    const whitespaceRoot = await createFixture();
    await writeJson(path.join(whitespaceRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [{ ...validRecommendation(), summary: { en: ["", "  "], "zh-CN": "有效内容" } }],
    });
    expect(runCompiler(whitespaceRoot).stderr).toContain(
      "summary.en line array must contain Markdown text",
    );

    const nonStringRoot = await createFixture();
    await writeJson(path.join(nonStringRoot, "data", "recommended-teams.json"), {
      schemaVersion: 1,
      teams: [{ ...validRecommendation(), summary: { en: ["valid", 42], "zh-CN": "有效内容" } }],
    });
    expect(runCompiler(nonStringRoot).stderr).toContain("summary.en[1] must be a string");
  });
});

async function createUpdateFixture() {
  const root = await createFixture();
  const data = path.join(root, "data");
  const upstream = path.join(root, "SKeyDB");
  const snapshot = path.join(upstream, "src/data/public-v3");
  const manifestFile = path.join(data, "meta/manifest.json");
  const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  manifest.gameDataVersion = "2.9.0.1";
  await writeJson(manifestFile, manifest);
  const recommendations = path.join(data, "recommended-teams.json");
  await writeJson(recommendations, {
    schemaVersion: 1,
    teams: [{ ...validRecommendation(), code: "@@AaaaWaaaaaaaCaaaP@@" }],
  });
  await writeJson(path.join(root, "translations/entities/zh-CN/awakeners/awakener-1.json"), {
    schemaVersion: 1,
    id: "awakener-1",
    kind: "awakener",
    fields: { name: { value: "一", sourceHash: sourceHash("Awakener One"), status: "reviewed" } },
  });

  await cp(path.join(data, "records"), path.join(snapshot, "records"), { recursive: true });
  const catalog = JSON.parse(await readFile(path.join(data, "meta/builder-catalog.json"), "utf8"));
  const assets = JSON.parse(await readFile(path.join(data, "meta/assets.json"), "utf8"));
  const original = JSON.parse(
    await readFile(path.join(data, "records/awakeners/awakener-1.json"), "utf8"),
  );
  // Reassign A to a new entity, so the old recommendation would still parse but load the wrong team.
  for (const [id, token] of [
    ["awakener-1", "X1"],
    ["awakener-2", "A"],
  ]) {
    const key = `records/awakeners/${id}.json`;
    await writeJson(path.join(snapshot, key), {
      ...original,
      id,
      lineupToken: token,
      name: `Updated ${id}`,
    });
    manifest.files[key] = await manifestMetadata(path.join(snapshot, key));
  }
  catalog.options.awakeners.push("awakener-2");
  assets.entities["awakener-2"] = { icon: "awakener-2-icon" };
  assets.assets["awakener-2-icon"] = { availability: { status: "available" } };

  for (const folder of ["awk-cards", "awk-portraits", "covenants", "posse", "wheels"]) {
    await mkdir(path.join(upstream, "src/assets", folder), { recursive: true });
  }
  const image = await readFile("data/assets/awk-cards/agrippa.webp");
  for (const id of Object.keys(assets.assets)) {
    const file = `src/assets/awk-cards/${id}.webp`;
    assets.assets[id].availability.path = file;
    await writeFile(path.join(upstream, file), image);
  }
  for (const [key, index] of Object.entries({
    "indexes/assets.json": assets,
    "indexes/builder-catalog.json": catalog,
  })) {
    await writeJson(path.join(snapshot, key), index);
    manifest.files[key] = await manifestMetadata(path.join(snapshot, key));
  }
  manifest.gameDataVersion = "2.10.0.1";
  await writeJson(path.join(snapshot, "manifest.json"), manifest);
  const run = () =>
    spawnSync(process.execPath, [path.resolve("scripts/update-game-data.mjs"), upstream], {
      cwd: root,
      env: { ...process.env, GITHUB_STEP_SUMMARY: path.join(root, "summary.md") },
      encoding: "utf8",
    });
  return { run, recommendations, manifestFile, manifest, snapshot };
}

describe("automatic catalog updates", () => {
  it("keeps stable selections through a token reassignment, reports fallback and is repeatable", async () => {
    const { run, recommendations } = await createUpdateFixture();
    const first = run();
    expect(first.status, first.stderr).toBe(0);
    expect(first.stdout).toContain("awakener-1.name");
    expect(first.stdout).toContain("awakener-2.name");
    const updated = await readFile(recommendations, "utf8");
    expect(JSON.parse(updated).teams[0]).toEqual({
      ...validRecommendation(),
      code: "@@X1aaaWaaaaaaaCaaaP@@",
    });
    const second = run();
    expect(second.status, second.stderr).toBe(0);
    expect(second.stdout).toContain("Re-encoded 0 recommended teams");
    expect(await readFile(recommendations, "utf8")).toBe(updated);
  });

  it("stops on a downgrade, missing selection or invalid index before changing data", async () => {
    const { run, manifestFile, manifest, snapshot, recommendations } = await createUpdateFixture();
    const original = await readFile(manifestFile, "utf8");
    const file = path.join(snapshot, "manifest.json");
    await writeJson(file, { ...manifest, gameDataVersion: "2.8.9.9" });
    expect(run().stderr).toContain("Refusing a game data downgrade");

    const key = "indexes/builder-catalog.json";
    const catalog = JSON.parse(await readFile(path.join(snapshot, key), "utf8"));
    catalog.options.awakeners = ["awakener-2"];
    await writeJson(path.join(snapshot, key), catalog);
    await writeJson(file, manifest);
    expect(run().stderr).toContain("Invalid size for indexes/builder-catalog.json");
    manifest.files[key] = await manifestMetadata(path.join(snapshot, key));
    await writeJson(file, manifest);
    expect(run().stderr).toContain("Removed selection awakener-1");

    manifest.files["records/awakeners/../../outside.json"] = {};
    await writeJson(file, manifest);
    expect(run().stderr).toContain("Invalid SKeyDB record path");
    expect(await readFile(manifestFile, "utf8")).toBe(original);
    expect(JSON.parse(await readFile(recommendations, "utf8")).teams[0].code).toBe(
      "@@AaaaWaaaaaaaCaaaP@@",
    );
  });
});
