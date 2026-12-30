import translations from "../generated/entity-translations.json" with { type: "json" };
import catalog from "../generated/game-data.json" with { type: "json" };

const records = Object.values(catalog.entities).flat();
const chinese: Record<string, { name?: string; description?: string }> = Object.assign(
  {},
  ...Object.values(translations.locales["zh-CN"]),
);

// Assert UI content by stable ID even when a patch changes just one translated field.
export function entityText(id: string) {
  const record = records.find((item) => item.id === id);
  if (!record) throw new Error(`Missing fixture entity ${id}`);
  const translated = chinese[id];
  return {
    name: record.name,
    zhName: translated?.name ?? record.name,
    zhDescription: translated?.description ?? record.description,
    translated,
  };
}
