import { describe, expect, it } from "vitest";

import { entityText } from "@/test/entity-text";

import { gameCatalog } from "./catalog";
import { localizeEntities, resolveEntityText } from "./entity-localization";

describe("entity localization", () => {
  it("keeps canonical entities immutable and falls back to English outside Chinese", () => {
    const entity = gameCatalog.entities.awakeners[0];
    const originalName = entity.name;
    const english = resolveEntityText(entity, "en");
    const unsupported = resolveEntityText(entity, "fr");

    expect(english.name).toBe(entity.name);
    expect(english.description).toBe(entity.description);
    expect(english.fallback).toEqual({ name: true, description: true, aliases: true });
    expect(unsupported).toEqual(english);
    expect(entity.name).toBe(originalName);
  });

  it("uses every current Chinese field and falls back only for missing or stale fields", () => {
    const entities = Object.values(gameCatalog.entities).flat();

    for (const entity of entities) {
      const text = resolveEntityText(entity, "zh-CN");
      const expected = entityText(entity.id);
      expect(text.name, entity.id).toBe(expected.zhName);
      expect(text.description, entity.id).toBe(expected.zhDescription);
      expect(text.fallback.name, entity.id).toBe(!expected.translated?.name);
      expect(text.fallback.description, entity.id).toBe(!expected.translated?.description);
    }
  });

  it("shows a new untranslated entity in English in the Chinese interface", () => {
    const entity = { ...gameCatalog.entities.awakeners[0], id: "awakener-untranslated" };
    expect(resolveEntityText(entity, "zh-CN")).toEqual(resolveEntityText(entity, "en"));
  });

  it("searches localized and canonical terms together", () => {
    const entity = gameCatalog.entities.awakeners.find(
      (candidate) => candidate.id === "awakener-0002",
    )!;
    const [view] = localizeEntities([entity], "zh-CN");

    expect(view.text.name).toBe(entityText(entity.id).zhName);
    if (entity.name === "Agrippa") expect(view.text.name).toBe("阿格里帕");
    expect(view.text.aliases).toEqual(entity.aliases);
    expect(view.text.fallback.aliases).toBe(true);
    expect(view.searchTerms).toContain(view.text.name);
    expect(view.searchTerms).toContain(entity.name);
    for (const alias of entity.aliases) expect(view.searchTerms).toContain(alias);
  });

  it("makes the new Ogier roster selectable and searchable in both languages", () => {
    const ids = ["awakener-0061", "wheel-0178", "wheel-0179", "wheel-0180", "posse-0063"];
    const entities = Object.values(gameCatalog.entities)
      .flat()
      .filter((entity) => ids.includes(entity.id));

    expect(entities.map((entity) => entity.id)).toEqual(ids);
    for (const entity of entities) {
      expect(entity.selectable).toBe(true);
      const localized = localizeEntities([entity], "zh-CN")[0];
      expect(localized.searchTerms).toContain(entity.name);
      expect(localized.searchTerms).toContain(localized.text.name);
    }
  });
});
