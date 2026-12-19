/*
 * File: pkg/verify.mjs
 * Desc: Checks the package exports, declarations and framework adapters.
 * Deps: Node.js, esbuild, Playwright and the package archive under test.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import { build } from "esbuild";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const pkg = JSON.parse(await readFile("package.json", "utf8"));
const output = path.resolve("dist/npm");
await mkdir(output, { recursive: true });
const npm = (args, cwd) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, encoding: "utf8" });
const [packed] = JSON.parse(npm(["pack", "--json", "--pack-destination", output], root));
const artifact = path.join(output, packed.filename);
const consumer = await mkdtemp(path.join(tmpdir(), "npm-view-"));
try {
  await writeFile(path.join(consumer, "package.json"), '{"private":true,"type":"module"}');
  npm(["install", "--ignore-scripts", "--no-audit", "--no-fund", artifact, ...process.argv.slice(2).map((p) => path.resolve(p))], consumer);
  const installed = path.join(consumer, "node_modules", pkg.name);
  for (const target of Object.values(pkg.exports)) {
    for (const file of typeof target === "string" ? [target] : Object.values(target)) await access(path.join(installed, file));
  }
  execFileSync(process.execPath, ["--input-type=module", "-e", `import {createInstance} from "${pkg.name}"; if (typeof createInstance !== "function") throw Error("Missing module entry");`], { cwd: consumer });
  const SAMPLE = "key: PACKAGE_SAMPLE";
  const imports = `import {createInstance} from "${pkg.name}"; import "${pkg.name}/style.css";`;
  const example = `const view = createInstance(document.body, ${JSON.stringify(SAMPLE)}); await view.ready; view.destroy();`;
  await writeFile(path.join(consumer, "consumer.mts"), imports + example);
  for (const [module, resolution] of [
    ["ESNext", "Bundler"],
    ["NodeNext", "NodeNext"]
  ]) {
    execFileSync(process.execPath, [path.join(root, "node_modules/typescript/bin/tsc"), "--noEmit", "--strict", "--noUncheckedSideEffectImports", "--module", module, "--moduleResolution", resolution, "--target", "ES2022", "consumer.mts"], {
      cwd: consumer
    });
  }

  // Bundle from the installed consumer and exercise the same public entry a browser application imports.
  await build({
    absWorkingDir: consumer,
    stdin: {
      contents:
        imports +
        `
    import {YAMLview, defineElement} from "${pkg.name}/element";
    const Element = defineElement();
    const host = new Element();
    if (host.localName !== YAMLview) throw Error("Unexpected custom element name");
    defineElement("package-test");
    host.value = ${JSON.stringify(SAMPLE)};
    host.addEventListener("ready", () => document.body.dataset.ready = "true");
    host.addEventListener("view-error", e => document.body.dataset.error = String(e.detail));
    document.body.append(host);`,
      resolveDir: consumer
    },
    bundle: true,
    format: "esm",
    target: "es2022",
    outfile: path.join(consumer, "demo.js"),
    logLevel: "silent"
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route("http://fixture.test/**", async (route) => {
      const asset = new URL(route.request().url()).pathname.slice(1);
      if (asset === "demo.js" || asset === "demo.css") {
        await route.fulfill({ path: path.join(consumer, asset), contentType: asset.endsWith(".js") ? "text/javascript" : "text/css" });
      } else await route.fulfill({ contentType: "text/html", body: '<link rel="stylesheet" href="/demo.css"><body><script type="module" src="/demo.js"></script>' });
    });
    await page.goto("http://fixture.test/");
    await page.waitForFunction(() => document.body.dataset.ready || document.body.dataset.error);
    assert.equal(await page.locator("body").getAttribute("data-error"), null);
    assert.ok(await page.locator("by-yaml-view").evaluate((host) => host.textContent.includes("PACKAGE_SAMPLE") || [...host.querySelectorAll("textarea")].some((field) => field.value.includes("PACKAGE_SAMPLE"))));
  } finally {
    await browser.close();
  }
  const digest =
    "sha512-" +
    createHash("sha512")
      .update(await readFile(artifact))
      .digest("base64");
  assert.equal(digest, packed.integrity);
  console.log(`${artifact}\n${digest}`);
} finally {
  await rm(consumer, { recursive: true, force: true });
}
