import { describe, expect, it } from "vitest";

import { gameCatalog } from "@/data-access/catalog";
import { shareCodes } from "@/test/share-codes";

import { decodeTeam, encodeTeam } from "./share-code";
import { createDefaultTeams } from "./team-rules";

describe("share-code codec", () => {
  it("encodes all 17 empty fields as the reserved empty token", () => {
    const result = encodeTeam(createDefaultTeams()[0]);

    expect(result).toEqual({ ok: true, code: `@@${"a".repeat(17)}@@` });
  });

  it("keeps the documented Xu lineup intact after token changes", () => {
    const sample = shareCodes.xu;
    const decoded = decodeTeam(sample);

    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.team.slots[0]).toEqual({
      awakenerId: "awakener-0054",
      wheelIds: ["wheel-0013", "wheel-0026"],
      covenantId: "covenant-0019",
    });
    expect(encodeTeam(decoded.team)).toEqual({ ok: true, code: sample });
  });

  it("round-trips a 2.6 team containing every new entity", () => {
    const team = createDefaultTeams()[0];
    team.slots[0].awakenerId = "awakener-0060";
    team.slots[0].wheelIds = ["wheel-0175", "wheel-0176"];
    team.slots[1].wheelIds[0] = "wheel-0177";
    team.posseId = "posse-0062";

    const encoded = encodeTeam(team);
    expect(encoded).toEqual({ ok: true, code: shareCodes.caraboo });
    if (!encoded.ok) return;

    const decoded = decodeTeam(encoded.code);
    expect(decoded).toMatchObject({ ok: true });
    if (!decoded.ok) return;
    expect(decoded.team.slots[0]).toMatchObject({
      awakenerId: "awakener-0060",
      wheelIds: ["wheel-0175", "wheel-0176"],
    });
    expect(decoded.team.slots[1].wheelIds[0]).toBe("wheel-0177");
    expect(decoded.team.posseId).toBe("posse-0062");
  });

  it("round-trips the 2.6.1 Ogier, wheels, and posse", () => {
    const team = createDefaultTeams()[0];
    team.slots[0].awakenerId = "awakener-0061";
    team.slots[0].wheelIds = ["wheel-0178", "wheel-0179"];
    team.slots[1].wheelIds[0] = "wheel-0180";
    team.posseId = "posse-0063";

    const encoded = encodeTeam(team);
    expect(encoded).toEqual({ ok: true, code: shareCodes.ogier });
    if (!encoded.ok) return;
    const decoded = decodeTeam(encoded.code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.team.slots[0]).toMatchObject({
      awakenerId: "awakener-0061",
      wheelIds: ["wheel-0178", "wheel-0179"],
    });
    expect(decoded.team.slots[1].wheelIds[0]).toBe("wheel-0180");
    expect(decoded.team.posseId).toBe("posse-0063");
  });

  it.each([
    [shareCodes.withPosse(64), "posse-0064"],
    [shareCodes.withPosse(65), "posse-0065"],
  ])("round-trips the 2.7 roster with two-character posse %s", (code, posseId) => {
    const team = createDefaultTeams()[0];
    team.slots[0] = {
      awakenerId: "awakener-0063",
      wheelIds: ["wheel-0185", "wheel-0186"],
      covenantId: "covenant-0022",
    };
    team.slots[1] = {
      awakenerId: "awakener-0062",
      wheelIds: ["wheel-0181", "wheel-0182"],
      covenantId: "covenant-0024",
    };
    team.slots[2].wheelIds = ["wheel-0183", "wheel-0184"];
    team.slots[2].covenantId = "covenant-0023";
    team.slots[3].wheelIds[0] = "wheel-0187";
    team.posseId = posseId;

    expect(encodeTeam(team)).toEqual({ ok: true, code });
    expect(decodeTeam(code)).toMatchObject({ ok: true, team: { slots: team.slots, posseId } });
  });

  it("rejects an incomplete two-character posse", () => {
    const prefix = gameCatalog.entities.posses.find((entity) => entity.lineupToken?.length === 2)
      ?.lineupToken?.[0];
    expect(prefix).toBeDefined();
    expect(decodeTeam(`@@${"a".repeat(16)}${prefix}@@`)).toEqual({
      ok: false,
      reason: "unknownPosse",
    });
  });

  it("rejects trailing data and case-changed tokens", () => {
    expect(decodeTeam(`@@${"a".repeat(17)}z@@`)).toMatchObject({ ok: false });

    const tokenWithCaseTwin = gameCatalog.entities.wheels.find((wheel) =>
      gameCatalog.entities.wheels.some(
        (candidate) =>
          candidate.id !== wheel.id &&
          candidate.lineupToken?.toLowerCase() === wheel.lineupToken?.toLowerCase(),
      ),
    );
    expect(tokenWithCaseTwin).toBeDefined();
    if (!tokenWithCaseTwin?.lineupToken) return;

    const team = createDefaultTeams()[0];
    team.slots[0].wheelIds[0] = tokenWithCaseTwin.id;
    const encoded = encodeTeam(team);
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    const changed = encoded.code.replace(
      tokenWithCaseTwin.lineupToken,
      tokenWithCaseTwin.lineupToken === tokenWithCaseTwin.lineupToken.toUpperCase()
        ? tokenWithCaseTwin.lineupToken.toLowerCase()
        : tokenWithCaseTwin.lineupToken.toUpperCase(),
    );
    const decoded = decodeTeam(changed);
    if (decoded.ok) {
      expect(decoded.team.slots[0].wheelIds[0]).not.toBe(tokenWithCaseTwin.id);
    } else {
      expect(decoded.reason).toMatch(/unknown|trailingData/);
    }
  });

  it("blocks a truthful code when a selected record has no token", () => {
    const tokenless = gameCatalog.entities.posses.find((posse) => !posse.lineupToken);
    expect(tokenless).toBeDefined();
    if (!tokenless) return;

    const team = createDefaultTeams()[0];
    team.posseId = tokenless.id;

    expect(encodeTeam(team)).toMatchObject({
      ok: false,
      reason: "noToken",
      entities: [{ kind: "posse", id: tokenless.id }],
    });
  });

  it("rejects imported codes that repeat a unique entity", () => {
    const team = createDefaultTeams()[0];
    const awakener = gameCatalog.entities.awakeners[0];
    team.slots[0].awakenerId = awakener.id;
    team.slots[1].awakenerId = awakener.id;
    const encoded = encodeTeam(team);
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;

    expect(decodeTeam(encoded.code)).toEqual({ ok: false, reason: "duplicateEntity" });
  });
});
