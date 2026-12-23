/*
 * File: __tests__/playground.cjs
 * Desc: One smoke check for the real playground's preview and copied starter.
 * Deps: node:assert/strict, node:fs/promises, node:path, node:test, playwright.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const test = require("node:test");
const { chromium, firefox, webkit } = require("playwright");
const engine = process.env.BROWSER_ENGINE || "chromium";
assert.ok(["chromium", "firefox", "webkit"].includes(engine), "Unsupported BROWSER_ENGINE");
const root = path.join(__dirname, "..");

test("YAML playground loads, updates, and copies a starter", { timeout: 30000 }, async (t) => {
  const browser = await { chromium, firefox, webkit }[engine].launch({
    timeout: 10000,
    ...(engine === "chromium"
      ? {
          channel: process.env.BROWSER_CHANNEL,
          executablePath: process.env.CHROMIUM_EXECUTABLE_PATH
        }
      : {})
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (value) => {
          window.copiedHTML = value;
        }
      }
    });
  });
  // ===== PROJECT ASSETS =====
  // Use real local companions behind the page's declared URLs, without contacting the CDN.
  const projects = {
    "spa.js": process.env.SPA_ASSETS_ROOT || path.join(root, "../spa.js"),
    "code.view": path.join(root, "../code.view"),
    "md.view": path.join(root, "../md.view"),
    "yaml.view": root
  };
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const remote = url.origin === "https://cdn.jsdelivr.net" && url.pathname.match(/^\/(?:gh\/byuwur|npm\/@byuwur)\/([^@/]+)@[^/]+\/(.+)$/);
    const directory = url.origin === "https://playground.test" ? root : remote && projects[remote[1]];
    if (!directory) return route.abort();
    const file = remote ? remote[2] : url.pathname.slice(1) || "index.html";
    const target = path.resolve(directory, file);
    if (!target.startsWith(path.resolve(directory) + path.sep)) return route.abort();
    let body;
    try {
      body = await fs.readFile(target);
    } catch (error) {
      // Project distributions are generated; test their authored counterparts locally.
      if (error.code !== "ENOENT") throw error;
      const suffix = [".min.js", ".min.css"].find((ext) => target.endsWith(ext));
      if (!suffix) throw error;
      body = await fs.readFile(target.slice(0, -suffix.length) + path.extname(target));
    }
    const contentType =
      {
        ".html": "text/html",
        ".css": "text/css",
        ".js": "text/javascript",
        ".json": "application/json",
        ".svg": "image/svg+xml"
      }[path.extname(file)] || "application/octet-stream";
    return route.fulfill({ body, contentType: `${contentType}; charset=UTF-8` });
  });
  // ===== BROWSER INTERACTIONS =====
  await page.goto("https://playground.test/index.html");
  const config = JSON.parse(await page.locator("#options-json").inputValue());
  assert.equal(config.sourceType, "text");
  assert.equal(config.controlsPosition, "top");
  assert.equal(await page.locator("#latest-release").getAttribute("href"), "https://github.com/byuwur/yaml.view/releases/latest");
  assert.equal(await page.locator("#download-release").getAttribute("href"), "https://github.com/byuwur/yaml.view/releases/latest/download/yaml.view.zip");
  assert.equal(await page.locator("#download-minified").getAttribute("href"), "https://github.com/byuwur/yaml.view/releases/latest/download/yaml.view.minified.zip");
  const preview = page.frameLocator("#preview-frame").locator(".byYAMLdocument");
  await preview.locator(".byYAMLkey").first().waitFor();
  const sizes = await preview.evaluate((viewer) => {
    const [decrease, reset, increase] = viewer.querySelectorAll(".byVIEWfontSize");
    const text = viewer.querySelector(".byYAMLkey");
    const layout = viewer.querySelector(".byYAMLchildren");
    const inset = viewer.querySelector(".byYAMLtree");
    const rem = parseFloat(getComputedStyle(viewer.ownerDocument.documentElement).fontSize);
    const size = () => parseFloat(getComputedStyle(text).fontSize) / rem;
    const padding = (node) => {
      const style = getComputedStyle(node);
      return [parseFloat(style.paddingTop) / rem, parseFloat(style.paddingLeft) / rem];
    };
    const frameMetrics = () =>
      [viewer, viewer.querySelector(".byVIEWtoolbar"), viewer.querySelector(".byVIEWstatus")]
        .filter(Boolean)
        .map((node) => {
          const style = getComputedStyle(node);
          return [style.fontSize, style.paddingLeft, style.paddingTop].join("/");
        })
        .join(" ");
    const initialFrame = frameMetrics();
    const initial = size();
    for (let i = 0; i < 20; i++) decrease.click();
    const minimumFrame = frameMetrics();
    const minimumDisabled = decrease.disabled && getComputedStyle(decrease).outlineStyle === "dashed";
    const steps = [];
    for (let i = 0; i <= 20; i++) {
      steps.push([size(), ...padding(inset), ...padding(layout)]);
      increase.click();
    }
    const maximumDisabled = increase.disabled && getComputedStyle(increase).outlineStyle === "dashed";
    const maximumFrame = frameMetrics();
    reset.click();
    return { steps, minimumDisabled, maximumDisabled, restored: size() === initial, stableFrame: initialFrame === minimumFrame && minimumFrame === maximumFrame };
  });
  assert.deepEqual(
    sizes.steps,
    Array.from({ length: 21 }, (_, i) => {
      const size = 0.5 + i * 0.125;
      return [size, 0.375, 0.5, 0, 1.25];
    })
  );
  assert.ok(sizes.minimumDisabled && sizes.maximumDisabled && sizes.restored && sizes.stableFrame);

  const originalText = await preview.locator(".byYAMLkey").first().elementHandle();
  const toolbar = await preview.locator(".byVIEWtoolbar").elementHandle();
  const content = await preview.locator(":scope > .byVIEWcontent").elementHandle();
  const palette = page.locator("#preview-palette");
  const originalPalette = await palette.inputValue();
  await palette.selectOption("bonyur");
  assert.equal(await preview.getAttribute("data-theme"), "bonyur");
  assert.equal(await originalText.evaluate((node) => node.isConnected), true);
  await palette.selectOption(originalPalette);
  const option = page.locator("#collapsed");
  await option.evaluate((input) => input.click());
  await preview.locator("details[open]").first().waitFor({ state: "hidden" });
  assert.equal(await toolbar.evaluate((node) => node.isConnected), true);
  assert.equal(await content.evaluate((node) => node.isConnected), true);
  await option.evaluate((input) => input.click());
  await page.locator(".preview-appearance > summary").click();
  const sizeField = page.locator("#preview-size");
  await sizeField.click();
  await sizeField.press("3");
  await sizeField.press("Tab");
  const increase = preview.getByRole("button", { name: "Increase text size" });
  await preview.locator(".byVIEWfontSize:disabled").filter({ hasText: "A+" }).waitFor();
  await preview.getByRole("button", { name: "Decrease text size" }).press("Enter");
  await page.locator("#preview-leading").click();
  await page.locator("#preview-leading").pressSequentially("1.7");
  await page.locator("#preview-leading").press("Tab");
  assert.equal(await increase.isEnabled(), true);
  await preview.getByRole("button", { name: "Reset text size" }).press("Enter");
  await preview.locator(".byVIEWfontSize:disabled").filter({ hasText: "A+" }).waitFor();
  await sizeField.click();
  await sizeField.press("ControlOrMeta+a");
  await sizeField.press("Backspace");
  await sizeField.press("Tab");
  assert.equal(await increase.isEnabled(), true);

  const colors = await preview.evaluate(async (viewer) => {
    const surface = viewer;
    const background = () => getComputedStyle(surface).backgroundColor;
    const toggle = viewer.querySelector(".byVIEWthemeToggle");
    const light = background();
    toggle.scrollIntoView({ block: "center" });
    toggle.click();
    const transition = viewer.activeViewTransition || document.activeViewTransition;
    await transition?.ready;
    const dark = background();
    const animations = document.getAnimations();
    const fades = animations.filter((animation) => animation.animationName === "by-view-theme-fade");
    const move = animations.find((animation) => animation.transitionProperty === "transform" && animation.effect.target === toggle);
    const switchDuration = move?.effect.getTiming().duration;
    const changingColors = animations.some(({ transitionProperty, effect }) => {
      if (!transitionProperty || !viewer.contains(effect.target)) return false;
      return transitionProperty.includes("color") || transitionProperty.startsWith("--");
    });
    const durations = fades.map((fade) => fade.effect.getTiming().duration);
    const rect = toggle.getBoundingClientRect();
    const clickable = toggle.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
    await transition?.finished;
    toggle.click();
    await (viewer.activeViewTransition || document.activeViewTransition)?.finished;
    return { light, dark, durations, switchDuration, clickable, changingColors, restored: background() };
  });
  assert.notEqual(colors.light, colors.dark);
  assert.deepEqual(colors.durations, [250]);
  assert.equal(colors.switchDuration, 300);
  assert.equal(colors.changingColors, false);
  assert.equal(colors.clickable, true);
  assert.equal(colors.restored, colors.light);
  await page.locator("#source").fill("message: PLAYGROUND_CORE");
  await page.locator("#render").click();
  await preview.filter({ hasText: "PLAYGROUND_CORE" }).waitFor();
  await page.locator("#copy-html").click();
  await page.waitForFunction(() => typeof window.copiedHTML === "string");
  assert.match(await page.evaluate(() => window.copiedHTML), /yaml(?:\.min)?\.js/);
  const readme = (await fs.readFile(path.join(root, "README.md"), "utf8")).replaceAll("\r\n", "\n");
  const choices = page.getByRole("group", { name: "Starter framework" });
  const FRAMEWORKS = ["HTML", "Vanilla JS", "React", "Angular", "Vue", "Svelte", "Solid", "Preact", "Next.js", "Nuxt", "SvelteKit", "Astro", "Web Components"];
  assert.deepEqual(
    (await choices.locator("label").allTextContents()).map((label) => label.trim()),
    FRAMEWORKS
  );
  const [firstChoice, secondChoice, row, codeBox] = await Promise.all([
    choices.locator("label").nth(0).boundingBox(),
    choices.locator("label").nth(1).boundingBox(),
    choices.boundingBox(),
    page.locator("#get-started .code-box").boundingBox()
  ]);
  assert.equal(firstChoice.y, secondChoice.y);
  assert.ok(secondChoice.x > firstChoice.x && row.y + row.height <= codeBox.y + 1);
  for (const label of await choices.locator("label").all()) {
    const name = (await label.innerText()).trim();
    if (name === "HTML") continue;
    await label.click();
    await page.locator("#get-started .copy-button").click();
    const source = await page.evaluate(() => window.copiedHTML);
    const lines = await page.locator("#integration-code .byCODEtext").allTextContents();
    assert.equal(lines.join("\n"), source, name);
    const file = await page.locator("#starter-filename").innerText();
    const section = readme.split(" " + name + "</summary>")[1]?.split("</details>")[0];
    assert.ok(section?.includes(file) && section.includes("\n" + source + "\n"), name + " README quick start");
    if (name === "SvelteKit") {
      const [fileDownload] = await Promise.all([page.waitForEvent("download"), page.locator("#download-html").click()]);
      assert.equal(fileDownload.suggestedFilename(), "+page.svelte");
      assert.equal(await fs.readFile(await fileDownload.path(), "utf8"), source);
    }
  }
  await choices.locator('label[for="starter-html"]').click();
  assert.equal(await page.locator("#html-assets").isVisible(), true);
  assert.deepEqual(errors, [], "No uncaught playground errors");
  assert.equal(await page.locator('link[href$="/code.view@latest/code.min.css"]').count(), 1);
  assert.equal(await page.locator('script[src$="/code.view@latest/code.min.js"]').count(), 1);
  await page.locator("#site-theme").click();
  assert.ok(await page.locator('#integration-code.dark[data-theme="monokai"] .byCODEtext').first().isVisible());
  const note = page.locator("#install-note");
  assert.ok(await note.evaluate((el) => el === el.parentElement.lastElementChild));
  await page.locator('label[for="starter-preact"]').click();
  assert.match(await note.innerText(), /preact\/compat/);
  await page.locator('label[for="starter-html"]').click();
  assert.doesNotMatch(await note.innerText(), /preact/i);
});
