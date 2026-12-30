import { describe, expect, it } from "vitest";

import { gameCatalog } from "@/data-access/catalog";
import { encodeTeam } from "@/domain/share-code";
import { createDefaultTeams } from "@/domain/team-rules";
import type { RecommendedTeamDefinition, RecommendedTeamsCatalog } from "@/domain/types";

import { recommendedTeamsCatalog, resolveRecommendedTeams } from "./recommended-teams";

const validCode = recommendedTeamsCatalog.teams[0].code;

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
  it("keeps every shipped recommendation bound to its original loadout", () => {
    const resolved = resolveRecommendedTeams(recommendedTeamsCatalog);
    expect(
      resolved.map(({ id, team }) => ({
        id,
        awakenerIds: team.slots.map((slot) => slot.awakenerId),
        wheelIds: team.slots.flatMap((slot) => slot.wheelIds),
        covenantIds: team.slots.map((slot) => slot.covenantId),
        posseId: team.posseId,
      })),
    ).toEqual([
      {
        id: "1",
        awakenerIds: ["awakener-0059", "awakener-0043", "awakener-0056", "awakener-0026"],
        wheelIds: [
          "wheel-0172",
          "wheel-0032",
          "wheel-0019",
          "wheel-0166",
          "wheel-0128",
          "wheel-0021",
          null,
          null,
        ],
        covenantIds: ["covenant-0014", "covenant-0001", "covenant-0001", null],
        posseId: "posse-0053",
      },
      {
        id: "2",
        awakenerIds: ["awakener-0035", "awakener-0034", "awakener-0032", "awakener-0050"],
        wheelIds: [
          "wheel-0014",
          "wheel-0055",
          "wheel-0131",
          "wheel-0104",
          "wheel-0056",
          null,
          "wheel-0107",
          null,
        ],
        covenantIds: ["covenant-0017", "covenant-0013", "covenant-0006", "covenant-0006"],
        posseId: "posse-0004",
      },
      {
        id: "3",
        awakenerIds: ["awakener-0054", "awakener-0018", "awakener-0029", "awakener-0047"],
        wheelIds: [
          "wheel-0013",
          "wheel-0026",
          "wheel-0016",
          "wheel-0034",
          "wheel-0052",
          "wheel-0024",
          "wheel-0090",
          "wheel-0027",
        ],
        covenantIds: ["covenant-0019", "covenant-0017", "covenant-0005", "covenant-0013"],
        posseId: "posse-0047",
      },
      {
        id: "4",
        awakenerIds: ["awakener-0055", "awakener-0057", "awakener-0011", "awakener-0009"],
        wheelIds: [
          "wheel-0060",
          "wheel-0122",
          "wheel-0167",
          "wheel-0044",
          "wheel-0051",
          "wheel-0120",
          null,
          null,
        ],
        covenantIds: ["covenant-0021", "covenant-0017", "covenant-0013", null],
        posseId: "posse-0049",
      },
      {
        id: "5",
        awakenerIds: ["awakener-0027", "awakener-0024", "awakener-0010", "awakener-0049"],
        wheelIds: [
          "wheel-0035",
          "wheel-0091",
          "wheel-0123",
          "wheel-0100",
          "wheel-0041",
          "wheel-0111",
          "wheel-0039",
          null,
        ],
        covenantIds: ["covenant-0018", "covenant-0006", "covenant-0013", "covenant-0006"],
        posseId: "posse-0038",
      },
      {
        id: "6",
        awakenerIds: ["awakener-0033", "awakener-0023", "awakener-0048", "awakener-0016"],
        wheelIds: ["wheel-0018", "wheel-0029", null, null, "wheel-0001", "wheel-0124", null, null],
        covenantIds: ["covenant-0004", "covenant-0006", "covenant-0013", "covenant-0006"],
        posseId: "posse-0046",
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
