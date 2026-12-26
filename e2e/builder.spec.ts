import { expect, test, type Page } from "@playwright/test";

async function importSampleTeam(page: Page) {
  await page.getByRole("button", { name: "Import" }).click();
  await page
    .getByRole("textbox", { name: "Morimens share code" })
    .fill("@@xgvNuyPxhvRxXro6vBnw2@@");
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("No cross-team conflicts.")).toBeVisible();
  await page.getByRole("button", { name: "Import team" }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => window.localStorage.clear());
  await page.reload();
});

test("uses the game branding and transitions between teams", async ({ page }, testInfo) => {
  await expect(page.getByRole("heading", { name: "Morimen Team Builder" })).toBeVisible();
  await expect(
    page.getByText("Build faster. Keep every key piece unique. Export game-ready codes.", {
      exact: true,
    }),
  ).toHaveCount(0);
  const brandIcon = page.locator(".brand-mark");
  await expect(brandIcon).toHaveAttribute("src", "./generated-assets/icons/game_icon.jpg");
  expect(await brandIcon.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(512);
  await expect(page.locator("link[rel='icon']")).toHaveAttribute(
    "href",
    "./generated-assets/icons/game_icon.jpg",
  );
  await expect(page.locator(".app-header").getByRole("button", { name: "Import" })).toHaveCount(0);
  await expect(page.locator(".app-header").getByRole("button", { name: "Reset" })).toHaveCount(0);
  await expect(page.locator(".team-rail").getByRole("button", { name: "Reset" })).toBeVisible();
  await expect(
    page.locator(".team-board__actions").getByRole("button", { name: "Import" }),
  ).toHaveCount(1);
  const headerMetrics = await page.evaluate(() => {
    const header = document.querySelector(".app-header")!.getBoundingClientRect();
    const brand = document.querySelector(".brand-mark")!.getBoundingClientRect();
    const dataButton = document
      .querySelector(".app-header__actions .button")!
      .getBoundingClientRect();
    return {
      headerHeight: header.height,
      brandWidth: brand.width,
      brandHeight: brand.height,
      dataButtonHeight: dataButton.height,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(headerMetrics.headerHeight).toBeLessThanOrEqual(
    testInfo.project.name === "mobile" ? 90 : 50,
  );
  expect(headerMetrics.brandWidth).toBeLessThanOrEqual(32);
  expect(headerMetrics.brandHeight).toBe(headerMetrics.brandWidth);
  expect(headerMetrics.dataButtonHeight).toBeLessThanOrEqual(30);
  expect(headerMetrics.overflowX).toBeLessThanOrEqual(0);

  const teamCards = page.locator(".team-rail-card");
  expect(await teamCards.count()).toBe(10);
  const board = page.locator(".team-board");

  await teamCards.nth(1).click();
  await expect(page.getByRole("heading", { name: "Team 2" })).toBeVisible();
  await expect(board).not.toHaveAttribute("data-team-transition", "out");
  await teamCards.nth(2).click();
  await expect(page.getByRole("heading", { name: "Team 3" })).toBeVisible();
  await expect(board).toHaveAttribute("data-team-transition", "idle");

  await teamCards.nth(9).click();
  await expect(page.getByRole("heading", { name: "Team 10" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Team 10" })).toBeVisible();
  const railMetrics = await page.evaluate(() => {
    const list = document.querySelector(".team-rail__list")!.getBoundingClientRect();
    const activeElement = document.querySelector<HTMLElement>(
      ".team-rail-card[data-active='true']",
    )!;
    const active = activeElement.getBoundingClientRect();
    const listElement = document.querySelector(".team-rail__list")!;
    const awakeners = activeElement.querySelector(".team-rail-card__awakeners")!;
    const wheels = activeElement.querySelector(".team-rail-card__wheels")!;
    const posse = activeElement.querySelector(".team-rail-card__posse")!;
    const contentFits = [awakeners, wheels, posse].every((element) => {
      const bounds = element.getBoundingClientRect();
      return (
        bounds.left >= active.left - 1 &&
        bounds.right <= active.right + 1 &&
        bounds.top >= active.top - 1 &&
        bounds.bottom <= active.bottom + 1
      );
    });
    return {
      activeTop: active.top,
      activeRight: active.right,
      activeBottom: active.bottom,
      listTop: list.top,
      listRight: list.right,
      listBottom: list.bottom,
      scrollHeight: listElement.scrollHeight,
      clientHeight: listElement.clientHeight,
      scrollWidth: listElement.scrollWidth,
      clientWidth: listElement.clientWidth,
      activeClientHeight: activeElement.clientHeight,
      activeScrollHeight: activeElement.scrollHeight,
      awakenersDisplay: getComputedStyle(awakeners).display,
      wheelsDisplay: getComputedStyle(wheels).display,
      posseDisplay: getComputedStyle(posse).display,
      awakenerCount: activeElement.querySelectorAll(".team-rail-card__awakener").length,
      wheelCount: activeElement.querySelectorAll(".team-rail-card__wheel").length,
      contentFits,
    };
  });
  expect(railMetrics.activeTop).toBeGreaterThanOrEqual(railMetrics.listTop - 1);
  expect(railMetrics.activeRight).toBeLessThanOrEqual(railMetrics.listRight + 1);
  expect(railMetrics.activeBottom).toBeLessThanOrEqual(railMetrics.listBottom + 1);
  expect(railMetrics.activeScrollHeight).toBeLessThanOrEqual(railMetrics.activeClientHeight + 1);
  expect(railMetrics.awakenersDisplay).not.toBe("none");
  expect(railMetrics.wheelsDisplay).not.toBe("none");
  expect(railMetrics.posseDisplay).not.toBe("none");
  expect(railMetrics.awakenerCount).toBe(4);
  expect(railMetrics.wheelCount).toBe(8);
  expect(railMetrics.contentFits).toBe(true);
  if (testInfo.project.name === "desktop") {
    expect(railMetrics.scrollHeight).toBeGreaterThan(railMetrics.clientHeight);
  } else {
    expect(railMetrics.scrollWidth).toBeGreaterThan(railMetrics.clientWidth);
  }

  await page.emulateMedia({ reducedMotion: "reduce" });
  await teamCards.nth(0).click();
  await expect(page.getByRole("heading", { name: "Team 1" })).toBeVisible();
  await expect(board).toHaveAttribute("data-team-transition", "idle");
});

test("browses and copies recommended teams without changing the builder", async ({
  page,
  context,
}, testInfo) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.locator(".team-rail-card").nth(1).click();
  await expect(page.getByRole("heading", { name: "Team 2" })).toBeVisible();

  await page.getByRole("tab", { name: "Recommended Teams" }).click();
  await expect(page.getByRole("heading", { name: "Recommended teams" })).toBeVisible();
  await expect(page.locator(".recommended-card")).toHaveCount(6);
  const firstCard = page.getByRole("article", { name: "1T GLotan", exact: true });
  await firstCard.getByRole("button", { name: "Copy code" }).click();
  await expect(firstCard.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "@@xpV3ly7XxJyYyh7aabkka7@@",
  );

  await page.getByRole("button", { name: "Switch to Simplified Chinese" }).click();
  const chineseCard = page.getByRole("article", { name: "1T神鲸", exact: true });
  await expect(chineseCard.getByRole("heading", { name: "核心思路", level: 4 })).toBeVisible();
  await expect(chineseCard.getByText("伤害极高，1T2T轻松删除道中")).toBeVisible();
  const markdownOverflow = await chineseCard
    .locator(".recommended-markdown")
    .evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
  expect(markdownOverflow.scrollWidth).toBeLessThanOrEqual(markdownOverflow.clientWidth + 1);
  await page.getByRole("button", { name: "切换到英文" }).click();

  const tabMetrics = await page.evaluate(() => {
    const header = document.querySelector(".app-header")!.getBoundingClientRect();
    const brand = document.querySelector(".app-header__brand")!.getBoundingClientRect();
    const tabs = document.querySelector(".app-tabs")!.getBoundingClientRect();
    return {
      headerCenter: header.left + header.width / 2,
      tabsCenter: tabs.left + tabs.width / 2,
      tabsTop: tabs.top,
      tabsWidth: tabs.width,
      brandBottom: brand.bottom,
      headerWidth: header.width,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  if (testInfo.project.name === "desktop") {
    expect(Math.abs(tabMetrics.tabsCenter - tabMetrics.headerCenter)).toBeLessThanOrEqual(2);
  } else {
    expect(tabMetrics.tabsTop).toBeGreaterThanOrEqual(tabMetrics.brandBottom - 1);
    expect(tabMetrics.tabsWidth).toBeGreaterThanOrEqual(tabMetrics.headerWidth - 24);
  }
  expect(tabMetrics.overflowX).toBeLessThanOrEqual(0);

  await page.getByRole("tab", { name: "Team Builder" }).click();
  await expect(page.getByRole("heading", { name: "Team 2" })).toBeVisible();
});

test("switches to Simplified Chinese and preserves it across reloads", async ({
  page,
}, testInfo) => {
  await page.getByRole("button", { name: "Switch to Simplified Chinese" }).click();

  await expect(page.getByRole("heading", { name: "忘却前夜队伍构筑器" })).toBeVisible();
  await expect(page.getByRole("button", { name: "切换到英文" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
  await expect(page.locator(".team-rail__heading")).toContainText("十队阵容");

  await page.getByRole("button", { name: "为第 1 个位置选择唤醒体" }).click();
  const pickerMotion = await page
    .locator(".entity-picker:not(.entity-picker--empty)")
    .evaluate((element) => ({
      animationName: getComputedStyle(element).animationName,
      animationDuration: getComputedStyle(element).animationDuration,
    }));
  expect(pickerMotion.animationName).toBe("entity-picker-fade-in");
  expect(pickerMotion.animationDuration).not.toBe("0s");
  await expect(page.getByLabel("主要筛选").getByRole("button", { name: "深海" })).toBeVisible();
  await expect(page.getByLabel("主要筛选").getByRole("button", { name: "血肉" })).toBeVisible();

  const chineseLayout = await page.evaluate(() => {
    const header = document.querySelector(".app-header")!.getBoundingClientRect();
    const actions = document.querySelector(".app-header__actions")!.getBoundingClientRect();
    return {
      headerHeight: header.height,
      actionsRight: actions.right,
      headerRight: header.right,
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  expect(chineseLayout.headerHeight).toBeLessThanOrEqual(
    testInfo.project.name === "mobile" ? 90 : 50,
  );
  expect(chineseLayout.actionsRight).toBeLessThanOrEqual(chineseLayout.headerRight);
  expect(chineseLayout.overflowX).toBeLessThanOrEqual(0);

  await page.reload();
  await expect(page.getByRole("heading", { name: "忘却前夜队伍构筑器" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-CN");
});

test("builds a slot, auto-advances, and restores it after reload", async ({ page }) => {
  await page.locator(".loadout-card__awakener").first().click();
  const firstRealmFilter = page.getByLabel("Primary filters").getByRole("button", { name: "All" });
  await expect(firstRealmFilter).toBeVisible();
  const filterBox = await firstRealmFilter.boundingBox();
  expect(filterBox?.height).toBeGreaterThanOrEqual(27);

  await page.getByRole("textbox", { name: "Search records" }).fill("Agrippa");
  await page.locator(".picker-card", { hasText: "Agrippa" }).click();

  await expect(page.getByRole("heading", { name: "Slot 1 · Wheel 1" })).toBeVisible();
  await expect(page.locator(".loadout-card").first()).toContainText("Agrippa");

  await page.reload();
  await expect(page.locator(".loadout-card").first()).toContainText("Agrippa");
});

test("previews and imports a documented game share code", async ({ page }) => {
  await importSampleTeam(page);

  await expect(page.getByText(/Team imported/)).toBeVisible();
  await expect(page.locator(".loadout-card").first()).not.toContainText("Choose awakener");
});

test("imports the complete 2.6 lineup with localized working artwork", async ({ page }) => {
  await page.getByRole("button", { name: "Import" }).click();
  await page.getByRole("textbox", { name: "Morimens share code" }).fill("@@4aaayiyvy0aaaaaaaaa8@@");
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("Caraboo", { exact: true })).toBeVisible();
  await expect(page.getByText("That Which is No Lie", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Import team" }).click();

  await expect(page.locator(".loadout-card").nth(0)).toContainText("Caraboo");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("Honeyed Deceit");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("Serene Truth");
  await expect(page.locator(".loadout-card").nth(1)).toContainText("Soul Synchronization");
  await expect(page.locator(".posse-slot")).toContainText("That Which is No Lie");

  const artwork = page.locator(".loadout-card .entity-artwork img, .posse-slot__icon img");
  await expect(artwork).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const image = artwork.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
  }

  await page.getByRole("button", { name: "Switch to Simplified Chinese" }).click();
  await expect(page.locator(".loadout-card").nth(0)).toContainText("卡拉布");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("蜜果的谎言");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("恬美真相");
  await expect(page.locator(".loadout-card").nth(1)).toContainText("魂灵同调");
  await expect(page.locator(".posse-slot")).toContainText("绝非谎言之物");
});

test("imports the new Ogier lineup in both languages with working artwork", async ({ page }) => {
  await page.getByRole("button", { name: "Import" }).click();
  await page
    .getByRole("textbox", { name: "Morimens share code" })
    .fill("@@xraaazazbzcaaaaaaaaa0@@");
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByText("Ogier: Oathbound", { exact: true })).toBeVisible();
  await expect(page.getByText("Pages Ever New", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Import team" }).click();

  await expect(page.locator(".loadout-card").nth(0)).toContainText("Ogier: Oathbound");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("Ever Sunward");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("Shadowed by the Past");
  await expect(page.locator(".loadout-card").nth(1)).toContainText("Darker than Darkness");
  await expect(page.locator(".posse-slot")).toContainText("Pages Ever New");

  const artwork = page.locator(".loadout-card .entity-artwork img, .posse-slot__icon img");
  await expect(artwork).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) {
    const image = artwork.nth(index);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);
  }

  await page.getByRole("button", { name: "Switch to Simplified Chinese" }).click();
  await expect(page.locator(".loadout-card").nth(0)).toContainText("负誓·奥吉尔");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("向阳而生");
  await expect(page.locator(".loadout-card").nth(0)).toContainText("往日如影随形");
  await expect(page.locator(".loadout-card").nth(1)).toContainText("从黑暗到黑暗");
  await expect(page.locator(".posse-slot")).toContainText("永续新篇");
});

test("imports the 2.7 roster and saves both new posses across languages", async ({ page }) => {
  await page.getByRole("button", { name: "Data", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("2.7.0.13");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Import" }).click();
  await page
    .getByRole("textbox", { name: "Morimens share code" })
    .fill("@@xtxsvuzhzgzdzezfzkzlaHJIaxc@@");
  await page.getByRole("button", { name: "Preview import" }).click();
  await expect(page.getByRole("dialog")).toContainText("The Unfallen Throne");
  await page.getByRole("button", { name: "Import team" }).click();

  const cards = page.locator(".loadout-card");
  await expect(cards.nth(0)).toContainText("Tulu: Godking");
  await expect(cards.nth(0)).toContainText("A Sleepless Wish");
  await expect(cards.nth(1)).toContainText("Vivian");
  await expect(cards.nth(1)).toContainText("The Seer's Riddle");
  await expect(cards.nth(2)).toContainText("Doom Recurring");
  await expect(cards.nth(3)).toContainText("A Shore Unreached");
  const art = page.locator(".loadout-card .entity-artwork img, .posse-slot img");
  await expect(art).toHaveCount(16);
  await expect
    .poll(() =>
      art.evaluateAll((images) =>
        images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true);

  await page.getByRole("button", { name: "Switch to Simplified Chinese" }).click();
  await expect(cards.nth(0)).toContainText("神王·图鲁");
  await expect(cards.nth(0)).toContainText("制造月亮");
  await expect(cards.nth(1)).toContainText("薇薇安");
  await expect(cards.nth(1)).toContainText("活体意志");
  const posse = page.locator(".posse-slot");
  await expect(posse).toContainText("未曾陷落的王座");
  await posse.click();
  await page.getByRole("textbox", { name: "搜索记录" }).fill("Nightborn Evil");
  await page.locator(".picker-card", { hasText: "来自暗夜的邪恶" }).click();
  await page.reload();
  await expect(posse).toContainText("来自暗夜的邪恶");
  await expect(posse).toContainText("魔药坩埚");
  await page.getByRole("button", { name: "切换到英文" }).click();
  await expect(posse).toContainText("Nightborn Evil");
  await expect(posse).not.toContainText(/derived:|Arg\d/);
});

test("supports a keyboard-first mobile picker flow", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Mobile-only smoke flow");

  await page.locator(".loadout-card__awakener").first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Awakener 1" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Search records" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Awakener 1" })).toBeHidden();
});

test("wraps picker filters within narrow screens", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop project controls viewport widths");

  await page.setViewportSize({ width: 320, height: 700 });
  await page.locator(".loadout-card__wheel").first().click();

  const primaryFilters = page.getByLabel("Primary filters");
  await expect(primaryFilters).toBeVisible();
  const filterLayout = await primaryFilters.evaluate((strip) => {
    const stripRect = strip.getBoundingClientRect();
    const buttons = [...strip.querySelectorAll("button")].map((button) =>
      button.getBoundingClientRect(),
    );

    return {
      rowCount: new Set(buttons.map((button) => Math.round(button.top))).size,
      buttonsFit: buttons.every(
        (button) => button.left >= stripRect.left - 1 && button.right <= stripRect.right + 1,
      ),
      documentOverflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });

  expect(filterLayout.rowCount).toBeGreaterThan(1);
  expect(filterLayout.buttonsFit).toBe(true);
  expect(filterLayout.documentOverflowX).toBeLessThanOrEqual(0);
});

test("adapts the formation from four columns to a single phone column", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop project controls viewport widths");

  await page.setViewportSize({ width: 2200, height: 1100 });
  const wideCards = await page
    .locator(".loadout-card")
    .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top)));
  expect(new Set(wideCards).size).toBe(1);
  const equipmentScale = await page.locator(".loadout-card").evaluateAll((cards) => {
    const covenant = cards[0].querySelector(".loadout-card__covenant")!;
    const wheel = cards[0].querySelector(".loadout-card__wheel")!;
    return {
      covenant: covenant.getBoundingClientRect().width,
      wheel: wheel.getBoundingClientRect().width,
    };
  });
  expect(equipmentScale.covenant / equipmentScale.wheel).toBeGreaterThanOrEqual(0.5);
  expect(equipmentScale.covenant / equipmentScale.wheel).toBeLessThanOrEqual(0.75);

  await page.setViewportSize({ width: 1366, height: 900 });
  await expect(page.locator(".team-rail__reset")).toBeVisible();
  const compactCards = await page
    .locator(".loadout-card")
    .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top)));
  expect(compactCards[0]).toBe(compactCards[1]);
  expect(compactCards[2]).toBeGreaterThan(compactCards[0]);

  await page.setViewportSize({ width: 412, height: 860 });
  await expect(page.locator(".team-rail__heading")).toBeVisible();
  await expect(page.locator(".team-rail__reset")).toBeVisible();
  const phoneCards = await page
    .locator(".loadout-card")
    .evaluateAll((cards) => cards.map((card) => Math.round(card.getBoundingClientRect().top)));
  expect(phoneCards[1]).toBeGreaterThan(phoneCards[0]);
  expect(phoneCards[2]).toBeGreaterThan(phoneCards[1]);
  expect(phoneCards[3]).toBeGreaterThan(phoneCards[2]);

  const posseDock = page.locator(".posse-slot");
  await expect(posseDock).toBeVisible();
  expect((await posseDock.boundingBox())!.y).toBeGreaterThan(
    (await page.locator(".loadout-card").last().boundingBox())!.y,
  );
});

test("keeps dense picker tiles contained at every responsive breakpoint", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop project controls viewport widths");

  await importSampleTeam(page);
  const teamCards = page.locator(".team-rail-card");
  expect(await teamCards.count()).toBe(10);
  await teamCards.nth(1).click();

  const awakenerSlots = page.locator(".loadout-card__awakener");
  expect(await awakenerSlots.count()).toBe(4);
  await awakenerSlots.first().click();
  await expect(page.getByRole("heading", { name: "Awakener 1" })).toBeVisible();
  await expect(page.getByText("Available", { exact: true })).toHaveCount(0);

  for (const viewport of [
    { width: 2200, height: 1100 },
    { width: 1366, height: 900 },
    { width: 1084, height: 920 },
    { width: 1020, height: 820 },
    { width: 700, height: 820 },
    { width: 390, height: 780 },
    { width: 320, height: 700 },
  ]) {
    await page.setViewportSize(viewport);
    const metrics = await page.evaluate(() => {
      const grid = document.querySelector(".picker-grid")!;
      const gridRect = grid.getBoundingClientRect();
      const cards = [...document.querySelectorAll(".picker-card")].slice(0, 24);
      const firstTop = cards[0]?.getBoundingClientRect().top ?? 0;
      return {
        documentOverflowX: document.documentElement.scrollWidth - window.innerWidth,
        visibleDescriptionCount: document.querySelectorAll(".picker-card__description").length,
        firstRowColumns: cards.filter(
          (card) => Math.abs(card.getBoundingClientRect().top - firstTop) <= 1,
        ).length,
        cards: cards.map((card) => {
          const cardRect = card.getBoundingClientRect();
          const footerRect = card.querySelector(".picker-card__footer")?.getBoundingClientRect();
          const name = card.querySelector(".picker-card__body > strong") as HTMLElement | null;
          const nameLineHeight = name ? Number.parseFloat(getComputedStyle(name).lineHeight) : 0;
          const artRect = card.querySelector(".entity-artwork")?.getBoundingClientRect();
          const visualRect = card.querySelector(".picker-card__visual")?.getBoundingClientRect();
          const title = card.getAttribute("title") ?? "";
          return {
            cardLeft: cardRect.left,
            cardRight: cardRect.right,
            footerBottom: footerRect?.bottom ?? cardRect.bottom,
            cardBottom: cardRect.bottom,
            nameHeight: name?.clientHeight ?? 0,
            nameTwoLines: nameLineHeight * 2,
            artWidth: artRect?.width ?? 0,
            artHeight: artRect?.height ?? 0,
            visualLeft: visualRect?.left ?? cardRect.left,
            visualRight: visualRect?.right ?? cardRect.right,
            titleLength: title.length,
          };
        }),
        gridLeft: gridRect.left,
        gridRight: gridRect.right,
      };
    });

    expect(metrics.documentOverflowX).toBeLessThanOrEqual(0);
    expect(metrics.visibleDescriptionCount).toBe(0);
    expect(metrics.firstRowColumns).toBeGreaterThanOrEqual(3);
    for (const card of metrics.cards) {
      expect(card.footerBottom).toBeLessThanOrEqual(card.cardBottom + 1);
      expect(card.cardLeft).toBeGreaterThanOrEqual(metrics.gridLeft - 1);
      expect(card.cardRight).toBeLessThanOrEqual(metrics.gridRight + 1);
      expect(card.nameHeight).toBeLessThanOrEqual(card.nameTwoLines + 1);
      expect(Math.abs(card.artWidth - card.artHeight)).toBeLessThanOrEqual(1);
      expect(card.visualLeft).toBeGreaterThanOrEqual(card.cardLeft);
      expect(card.visualRight).toBeLessThanOrEqual(card.cardRight);
      expect(card.titleLength).toBeGreaterThan(0);
    }
  }

  const usedCard = page.locator(".picker-card--used").first();
  await expect(usedCard).toBeVisible();
  await expect(page.getByText("Move from", { exact: false })).toHaveCount(0);
  const replaceOverlay = usedCard.locator(".picker-card__used-overlay");
  expect(await replaceOverlay.evaluate((element) => getComputedStyle(element).opacity)).toBe("0");
  await usedCard.hover();
  await expect
    .poll(() => replaceOverlay.evaluate((element) => getComputedStyle(element).opacity))
    .toBe("1");
  await usedCard.focus();
  await expect
    .poll(() => replaceOverlay.evaluate((element) => getComputedStyle(element).opacity))
    .toBe("1");
});

test("uses icon-only picker realms and centers iconless posse badges", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop project controls visual geometry");

  await page.getByRole("button", { name: "Team posse: Empty" }).click();

  const iconOnlyBadge = page.locator(".picker-card .realm-badge--icon-only").first();
  await expect(iconOnlyBadge).toBeVisible();
  await expect(iconOnlyBadge).toHaveAttribute("aria-label", /Aequor|Caro|Chaos|Ultra/);
  await expect(iconOnlyBadge.locator("span")).toHaveCount(0);
  const iconGeometry = await iconOnlyBadge.evaluate((element) => {
    const badge = element.getBoundingClientRect();
    const icon = element.querySelector("img")!.getBoundingClientRect();
    return {
      badgeWidth: badge.width,
      iconWidth: icon.width,
      iconHeight: icon.height,
      background: getComputedStyle(element).backgroundColor,
      borderWidth: getComputedStyle(element).borderTopWidth,
      boxShadow: getComputedStyle(element).boxShadow,
      horizontalCenterOffset: Math.abs(icon.x + icon.width / 2 - (badge.x + badge.width / 2)),
      verticalCenterOffset: Math.abs(icon.y + icon.height / 2 - (badge.y + badge.height / 2)),
    };
  });
  expect(iconGeometry.badgeWidth).toBe(24);
  expect(iconGeometry.iconWidth).toBe(24);
  expect(iconGeometry.iconHeight).toBe(iconGeometry.iconWidth);
  expect(iconGeometry.horizontalCenterOffset).toBeLessThanOrEqual(1);
  expect(iconGeometry.verticalCenterOffset).toBeLessThanOrEqual(1);
  expect(iconGeometry.background).toBe("rgba(0, 0, 0, 0)");
  expect(iconGeometry.borderWidth).toBe("0px");
  expect(iconGeometry.boxShadow).toBe("none");

  for (const label of ["Other", "FL"]) {
    const badge = page.locator(".picker-card .realm-badge--text-only", { hasText: label }).first();
    await expect(badge).toBeVisible();
    if (label === "FL") await expect(badge).toHaveAttribute("aria-label", "Faded Legacy");

    const insets = await badge.evaluate((element) => {
      const badgeRect = element.getBoundingClientRect();
      const textRect = element.querySelector("span")!.getBoundingClientRect();
      return {
        left: textRect.left - badgeRect.left,
        right: badgeRect.right - textRect.right,
      };
    });

    expect(Math.abs(insets.left - insets.right)).toBeLessThanOrEqual(1);
  }

  await expect(page.locator(".picker-card", { hasText: "Primordial Memory" })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Search records" }).fill("Primordial Memory");
  await expect(page.locator(".picker-card")).toHaveCount(0);
  await expect(page.getByText("No matching records.")).toBeVisible();
});

test("animates empty and filled selection slots and respects reduced motion", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Desktop project controls hover behavior");

  const emptySlots = [
    page.locator(".loadout-card__awakener[data-empty='true']").first(),
    page.locator(".loadout-card__wheel[data-empty='true']").first(),
    page.locator(".loadout-card__covenant[data-empty='true']").first(),
    page.locator(".posse-slot[data-empty='true']"),
  ];

  for (const slot of emptySlots) {
    await slot.hover();
    await expect
      .poll(() => slot.evaluate((element) => getComputedStyle(element).transform))
      .not.toBe("none");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBe(0);
  }

  await emptySlots[1].focus();
  await expect
    .poll(() => emptySlots[1].evaluate((element) => getComputedStyle(element).transform))
    .not.toBe("none");

  await importSampleTeam(page);
  const filledSlots = [
    page.locator(".loadout-card__awakener[data-empty='false']").first(),
    page.locator(".loadout-card__wheel[data-empty='false']").first(),
    page.locator(".loadout-card__covenant[data-empty='false']").first(),
    page.locator(".posse-slot[data-empty='false']"),
  ];

  for (const slot of filledSlots) {
    await slot.hover();
    await expect
      .poll(() => slot.evaluate((element) => getComputedStyle(element).transform))
      .not.toBe("none");
  }

  await page.evaluate(() => window.localStorage.clear());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();

  const reducedMotionSlot = page.locator(".loadout-card__awakener[data-empty='true']").first();
  await reducedMotionSlot.hover();
  expect(await reducedMotionSlot.evaluate((element) => getComputedStyle(element).transform)).toBe(
    "none",
  );
  expect(
    await reducedMotionSlot.evaluate((element) => getComputedStyle(element).boxShadow),
  ).not.toBe("none");
});
