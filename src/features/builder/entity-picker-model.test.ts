import { describe, expect, it } from "vitest";

import { gameCatalog } from "@/data-access/catalog";
import { localizeEntities } from "@/data-access/entity-localization";
import { createDefaultTeams } from "@/domain/team-rules";

import { buildPickerViews, entitiesForTarget } from "./entity-picker-model";

describe("entity picker model", () => {
  it("excludes compatibility entities and keeps availability groups ordered", () => {
    const target = { kind: "posse", teamId: "team-1" } as const;
    const entities = entitiesForTarget(target);
    expect(entities.every((entity) => entity.selectable)).toBe(true);
    expect(entities).toHaveLength(
      gameCatalog.entities.posses.filter((entity) => entity.selectable).length,
    );

    const teams = createDefaultTeams();
    teams[1].posseId = entities[0].id;
    const views = buildPickerViews({
      entities: localizeEntities(entities, "en"),
      target,
      teams,
      query: "",
      filter: "ALL",
      rarity: "ALL",
      collator: new Intl.Collator("en"),
    });
    expect(views.at(-1)).toMatchObject({ entity: { id: entities[0].id }, used: true });
  });

  it("finds every 2.6 entity by its English and Chinese name", () => {
    const cases = [
      ["awakener", "awakener-0060", "Caraboo", "卡拉布"],
      ["wheel", "wheel-0175", "Honeyed Deceit", "蜜果的谎言"],
      ["wheel", "wheel-0176", "Serene Truth", "恬美真相"],
      ["wheel", "wheel-0177", "Soul Synchronization", "魂灵同调"],
      ["posse", "posse-0062", "That Which is No Lie", "绝非谎言之物"],
    ] as const;

    for (const [kind, id, englishName, chineseName] of cases) {
      const target =
        kind === "awakener"
          ? ({ kind, teamId: "team-1", slotIndex: 0 } as const)
          : kind === "wheel"
            ? ({ kind, teamId: "team-1", slotIndex: 0, wheelIndex: 0 } as const)
            : ({ kind, teamId: "team-1" } as const);
      const entities = entitiesForTarget(target);

      for (const [language, query] of [
        ["en", englishName],
        ["zh-CN", chineseName],
      ] as const) {
        const views = buildPickerViews({
          entities: localizeEntities(entities, language),
          target,
          teams: createDefaultTeams(),
          query,
          filter: "ALL",
          rarity: "ALL",
          collator: new Intl.Collator(language),
        });
        expect(
          views.map((view) => view.entity.id),
          `${language}: ${query}`,
        ).toContain(id);
      }
    }
  });
});
