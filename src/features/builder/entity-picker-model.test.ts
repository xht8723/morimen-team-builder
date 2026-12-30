import { describe, expect, it } from "vitest";

import { gameCatalog } from "@/data-access/catalog";
import { localizeEntities } from "@/data-access/entity-localization";
import { createDefaultTeams } from "@/domain/team-rules";
import { entityText } from "@/test/entity-text";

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

  it("finds the 2.6 and 2.7 additions by English and Chinese name", () => {
    const cases = [
      ["awakener", "awakener-0060", "Caraboo", "卡拉布"],
      ["wheel", "wheel-0175", "Honeyed Deceit", "蜜果的谎言"],
      ["wheel", "wheel-0176", "Serene Truth", "恬美真相"],
      ["wheel", "wheel-0177", "Soul Synchronization", "魂灵同调"],
      ["posse", "posse-0062", "That Which is No Lie", "绝非谎言之物"],
      ["awakener", "awakener-0062", "Vivian", "薇薇安"],
      ["awakener", "awakener-0063", "Tulu: Godking", "神王·图鲁"],
      ["wheel", "wheel-0181", "The Seer's Riddle", "先知的难题"],
      ["wheel", "wheel-0182", "She and Her Tree Hole", "她和她的树洞"],
      ["wheel", "wheel-0183", "Imago's Clinic", "伊玛戈的诊室"],
      ["wheel", "wheel-0184", "Next Time It Rains", "下一个雨天"],
      ["wheel", "wheel-0185", "A Sleepless Wish", "不眠的夙愿"],
      ["wheel", "wheel-0186", "A Deathless Dream", "不朽之梦"],
      ["wheel", "wheel-0187", "A Shore Unreached", "未抵之地"],
      ["covenant", "covenant-0022", "Lunawright", "制造月亮"],
      ["covenant", "covenant-0023", "Doom Recurring", "厄运再现"],
      ["covenant", "covenant-0024", "Mare Cogitans", "活体意志"],
      ["posse", "posse-0064", "Nightborn Evil", "来自暗夜的邪恶"],
      ["posse", "posse-0065", "The Unfallen Throne", "未曾陷落的王座"],
    ] as const;

    for (const [kind, id, originalName, chineseName] of cases) {
      const expected = entityText(id);
      if (expected.name === originalName) expect(expected.zhName).toBe(chineseName);
      const target =
        kind === "awakener" || kind === "covenant"
          ? ({ kind, teamId: "team-1", slotIndex: 0 } as const)
          : kind === "wheel"
            ? ({ kind, teamId: "team-1", slotIndex: 0, wheelIndex: 0 } as const)
            : ({ kind, teamId: "team-1" } as const);
      const entities = entitiesForTarget(target);

      for (const [language, query] of [
        ["en", expected.name],
        ["zh-CN", expected.zhName],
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
