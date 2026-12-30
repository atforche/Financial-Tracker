import { type Page, expect, test } from "@playwright/test";
import { openPage, signIn, signInAs, standardSubject } from "@/e2e/helpers";

test.use({ viewport: { width: 390, height: 844 } });

/**
 * Finds the content that is cut off at the right, by the screen or by a card. Cards hide what doesn't fit, so the page
 * never becomes wider than the screen, and its width can't show the problem.
 */
const findCutOffContent = async function (page: Page): Promise<string[]> {
  return page.getByRole("main").evaluate((main) => {
    const screenWidth = document.documentElement.clientWidth;

    /**
     * Gets the right edge of the area that the element is visible in, if anything outside it is lost.
     */
    const getVisibleEdge = function (element: Element): number {
      for (
        let ancestor = element.parentElement;
        ancestor !== null && ancestor !== main;
        ancestor = ancestor.parentElement
      ) {
        const { overflowX } = getComputedStyle(ancestor);
        if (overflowX === "auto" || overflowX === "scroll") {
          return Infinity;
        }
        if (overflowX === "hidden" || overflowX === "clip") {
          return Math.min(ancestor.getBoundingClientRect().right, screenWidth);
        }
      }
      return screenWidth;
    };
    return (
      [...main.querySelectorAll("*")]
        // Fields contain invisible copies of their labels
        .filter((element) => element.closest("[aria-hidden=true]") === null)
        .filter((element) => {
          const { height, right, width } = element.getBoundingClientRect();
          // Allows for positions being rounded to whole pixels
          return width > 0 && height > 0 && right > getVisibleEdge(element) + 1;
        })
        .map((element) => element.outerHTML.slice(0, 200))
    );
  });
};

/**
 * Expects a page to fit on the screen with nothing cut off.
 */
const expectFitsScreen = async function (
  page: Page,
  path: string,
): Promise<void> {
  await openPage(page, path);
  expect(await findCutOffContent(page)).toEqual([]);
};

for (const path of [
  "/",
  "/accounting-periods/workspace",
  "/accounts/workspace",
  "/funds/workspace",
  "/locations",
  "/recurring-charges",
  "/recurring-charges/create",
  "/transactions/workspace",
  "/transactions/workspace/create",
]) {
  test(`${path} fits a phone screen`, async ({ page }) => {
    await signInAs(page, standardSubject);
    await expectFitsScreen(page, path);
  });
}

test("/admin/users fits a phone screen", async ({ page }) => {
  await signIn(page, "/admin/users");
  await expectFitsScreen(page, "/admin/users");
});

test("content that is cut off is found", async ({ page }) => {
  await signInAs(page, standardSubject);
  await openPage(page, "/transactions/workspace/create");
  await page
    .getByRole("main")
    .locator(".MuiPaper-root")
    .first()
    .evaluate((card) => {
      const wideContent = document.createElement("div");
      wideContent.style.cssText = "width: 600px; height: 10px";
      card.append(wideContent);
    });
  expect(await findCutOffContent(page)).toHaveLength(1);
});
