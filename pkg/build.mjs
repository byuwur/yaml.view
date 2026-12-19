/*
 * File: pkg/build.mjs
 * Desc: Builds the package distribution, including framework adapters and type declarations.
 * Deps: @angular/compiler-cli, node:fs/promises, node:path, node:url, svelte/compiler, typescript.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import { formatDiagnostics, performCompilation } from "@angular/compiler-cli";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "svelte/compiler";
import ts from "typescript";

const pkg = fileURLToPath(new URL(".", import.meta.url));
const dist = path.join(pkg, "dist");
await mkdir(dist, { recursive: true });
const staging = await mkdtemp(path.join(dist, "build-"));

// Angular and Svelte emit sibling imports. Their compiled entries live one level below the source.
async function emit(name, code) {
  const file = path.join(staging, name);
  await writeFile(file, code.replaceAll('"./binding.mjs"', '"../binding.mjs"'));
  await rename(file, path.join(dist, name));
}

try {
  // Framework types remain optional peers. Emit each typed entry in isolation.
  for (const name of ["react", "vue", "solid", "element"]) {
    const fileName = name + ".mts";
    const source = await readFile(path.join(pkg, fileName), "utf8");
    const options = { fileName, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } };
    const declarations = ts.transpileDeclaration(source, options);
    if (declarations.diagnostics?.length) throw new Error(formatDiagnostics(declarations.diagnostics));
    await emit(name + ".mjs", ts.transpileModule(source, options).outputText);
    await emit(name + ".d.mts", declarations.outputText);
  }

  const { diagnostics } = performCompilation({
    rootNames: [path.join(pkg, "angular.ts")],
    options: {
      rootDir: pkg,
      outDir: staging,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      experimentalDecorators: true,
      declaration: true,
      skipLibCheck: true,
      strict: true,
      compilationMode: "partial"
    }
  });
  if (diagnostics.some((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)) {
    throw new Error(formatDiagnostics(diagnostics));
  }
  await emit("angular.mjs", await readFile(path.join(staging, "angular.js"), "utf8"));
  await emit("angular.d.mts", await readFile(path.join(staging, "angular.d.ts"), "utf8"));

  const source = await readFile(path.join(pkg, "YAMLview.svelte"), "utf8");
  for (const generate of ["client", "server"]) {
    const { js } = compile(source, { filename: "YAMLview.svelte", generate });
    await emit(generate === "client" ? "svelte.mjs" : "svelte.server.mjs", js.code + "\n");
  }
} finally {
  await rm(staging, { recursive: true, force: true });
}
