import { describe, expect, it } from "vitest";

import { gameCatalog } from "@/data-access/catalog";
import { encodeTeam } from "@/domain/share-code";
import { createDefaultTeams } from "@/domain/team-rules";
import type { RecommendedTeamDefinition, RecommendedTeamsCatalog } from "@/domain/types";

import { recommendedTeamsCatalog, resolveRecommendedTeams } from "./recommended-teams";

const validCode = "@@nLg59yHeyGfyQyeyRkmthj@@";

function definition(
  id: string,
  code: string,
  name = { en: "Readable team", "zh-CN": "可读队伍" },
): RecommendedTeamDefinition {
  return {
    id,
    name,
    summary: { en: "Runtime fixture.", "zh-CN": "运行时测试。" },
    code,
  };
}

function catalog(...teams: RecommendedTeamDefinition[]): RecommendedTeamsCatalog {
  return { schemaVersion: 1, teams };
}

describe("recommended team resolution", () => {
  it("keeps every shipped recommendation bound to its intended awakeners", () => {
    expect(
      resolveRecommendedTeams(recommendedTeamsCatalog).map((recommendation) => ({
        id: recommendation.id,
        awakenerIds: recommendation.team.slots.map((slot) => slot.awakenerId),
      })),
    ).toEqual([
      {
        id: "1",
        awakenerIds: ["awakener-0059", "awakener-0043", "awakener-0056", "awakener-0026"],
      },
      {
        id: "2",
        awakenerIds: ["awakener-0035", "awakener-0034", "awakener-0032", "awakener-0050"],
      },
      {
        id: "3",
        awakenerIds: ["awakener-0054", "awakener-0018", "awakener-0029", "awakener-0047"],
      },
      {
        id: "4",
        awakenerIds: ["awakener-0055", "awakener-0057", "awakener-0011", "awakener-0009"],
      },
      {
        id: "5",
        awakenerIds: ["awakener-0027", "awakener-0024", "awakener-0010", "awakener-0049"],
      },
      {
        id: "6",
        awakenerIds: ["awakener-0033", "awakener-0023", "awakener-0048", "awakener-0016"],
      },
    ]);
  });

  it("decodes valid codes while preserving source metadata and code", () => {
    const source = definition("valid", validCode);

    expect(resolveRecommendedTeams(catalog(source))).toEqual([
      expect.objectContaining({
        ...source,
        team: expect.objectContaining({ id: "recommended-valid", name: "Readable team" }),
      }),
    ]);
  });

  it("requires an exact wrapper and silently omits invalid or outdated codes", () => {
    const resolved = resolveRecommendedTeams(
      catalog(
        definition("valid", validCode),
        definition("prefixed", `prefix${validCode}`),
        definition("outdated", "@@zzzz@@"),
        definition("malformed", "not-a-team-code"),
      ),
    );

    expect(resolved.map((recommendation) => recommendation.id)).toEqual(["valid"]);
  });

  it("silently omits duplicate-entity and realm-invalid codes", () => {
    const duplicateTeam = createDefaultTeams()[0];
    const duplicateAwakener = gameCatalog.entities.awakeners.find(
      (awakener) => awakener.lineupToken,
    );
    expect(duplicateAwakener).toBeDefined();
    if (!duplicateAwakener) return;
    duplicateTeam.slots[0].awakenerId = duplicateAwakener.id;
    duplicateTeam.slots[1].awakenerId = duplicateAwakener.id;
    const duplicateCode = encodeTeam(duplicateTeam);
    expect(duplicateCode.ok).toBe(true);
    if (!duplicateCode.ok) return;

    const realmTeam = createDefaultTeams()[0];
    const realmAwakeners = ["AEQUOR", "CARO", "CHAOS"].map((realm) =>
      gameCatalog.entities.awakeners.find(
        (awakener) => awakener.realm === realm && awakener.lineupToken,
      ),
    );
    expect(realmAwakeners.every(Boolean)).toBe(true);
    realmAwakeners.forEach((awakener, index) => {
      realmTeam.slots[index].awakenerId = awakener?.id ?? null;
    });
    const realmCode = encodeTeam(realmTeam);
    expect(realmCode.ok).toBe(true);
    if (!realmCode.ok) return;

    expect(
      resolveRecommendedTeams(
        catalog(definition("duplicate", duplicateCode.code), definition("realms", realmCode.code)),
      ),
    ).toEqual([]);
  });

  it("returns an empty list when every code is invalid", () => {
    expect(
      resolveRecommendedTeams(catalog(definition("one", ""), definition("two", "@@unknown@@"))),
    ).toEqual([]);
  });
});
