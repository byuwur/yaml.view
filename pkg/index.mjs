/*
 * File: pkg/index.mjs
 * Desc: Exports the package entry points for ES module consumers.
 * Deps: ../yaml.js.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

if (typeof window !== "undefined") await import("../yaml.js");

export const byYAMLviewer =
  typeof window !== "undefined"
    ? window.byYAMLviewer
    : () => {
        throw new Error("yaml.view requires a browser to render.");
      };
export default byYAMLviewer;

const owners = new WeakMap();

export function createInstance(host, value, options = {}) {
  if (typeof HTMLElement === "undefined" || !(host instanceof HTMLElement)) throw new TypeError("createInstance requires a browser HTMLElement.");
  const initialText = value === undefined && !owners.has(host) ? host.textContent : "";
  let target, api, ready, previous;
  const observer = new MutationObserver(() => {
    if (target && target.parentNode !== host) instance.destroy();
  });

  function mount(input, settings) {
    const next = host.ownerDocument.createElement("div");
    if (input === undefined) next.textContent = initialText;
    if (host.hasAttribute("data-theme")) next.dataset.theme = host.dataset.theme;
    for (const mode of ["light", "dark"]) next.classList.toggle(mode, host.classList.contains(mode));
    host.append(next);
    let controller;
    try {
      controller = byYAMLviewer(next, input, settings);
    } catch (error) {
      next.remove();
      throw error;
    }
    owners.get(host)?.destroy();
    host.replaceChildren(next);
    target = next;
    api = controller;
    ready = api.ready.then((done) => done && next.parentNode === host);
    owners.set(host, instance);
    observer.observe(host, { childList: true });
  }

  const instance = {
    get api() {
      return api;
    },
    get ready() {
      return ready;
    },
    update(input, options = {}) {
      if (target?.parentNode !== host) return Promise.resolve(false);
      const next = { ...options };
      const changes = {};
      for (const key of new Set([...Object.keys(previous), ...Object.keys(next)])) {
        if (!Object.is(previous[key], next[key])) changes[key] = next[key];
      }
      if (!Object.is(value, input) || "sourceType" in changes || Object.keys(changes).some((key) => next[key] === undefined)) {
        mount(input, next);
      } else if (Object.keys(changes).length) {
        ready = api.setOptions(changes) ?? api.ready;
      }
      value = input;
      previous = next;
      return ready;
    },
    destroy() {
      if (!target) return;
      observer.disconnect();
      if (owners.get(host) === instance) owners.delete(host);
      const old = target;
      target = undefined;
      old.remove();
      api.destroy();
    }
  };
  previous = { ...options };
  mount(value, previous);
  return instance;
}
