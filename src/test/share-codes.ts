import catalog from "../generated/game-data.json" with { type: "json" };

// Fixtures use the numeric part of each stable ID. Zero is an empty slot.
// Build the wire format independently of the codec under test.
function tokens(scope: keyof typeof catalog.entities, ids: number[]) {
  return ids
    .map((number) => {
      if (!number) return "a";
      const id = `${scope.slice(0, -1)}-${String(number).padStart(4, "0")}`;
      const token = catalog.entities[scope].find((entity) => entity.id === id)?.lineupToken;
      if (!token) throw new Error(`Missing share-code fixture token for ${id}`);
      return token;
    })
    .join("");
}

function sample(awakeners: number[], wheels: number[], covenants: number[], posse: number) {
  return `@@${tokens("awakeners", awakeners)}${tokens("wheels", wheels)}${tokens("covenants", covenants)}${tokens("posses", [posse])}@@`;
}

const throneWheels = [185, 186, 181, 182, 183, 184, 187, 0];
const throneCovenants = [22, 24, 23, 0];

export const shareCodes = {
  xu: sample([54, 29, 48, 37], [13, 26, 52, 24, 40, 90, 22, 79], [19, 5, 13, 20], 47),
  caraboo: sample([60, 0, 0, 0], [175, 176, 177, 0, 0, 0, 0, 0], [0, 0, 0, 0], 62),
  ogier: sample([61, 0, 0, 0], [178, 179, 180, 0, 0, 0, 0, 0], [0, 0, 0, 0], 63),
  unfallenThrone: sample([63, 62, 29, 37], throneWheels, throneCovenants, 65),
  withPosse: (posse: number) => sample([63, 62, 0, 0], throneWheels, throneCovenants, posse),
};
