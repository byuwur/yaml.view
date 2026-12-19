/*
 * File: pkg/binding.mjs
 * Desc: Mounts, updates and disposes an instance on a host element.
 * Deps: ./index.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

export function bindView(host, callbacks = {}) {
  let instance;
  let revision = 0;
  let disposed = false;
  let previousValue;
  let previousOptions;

  async function update(value, options = {}) {
    if (disposed) return;
    const next = { ...options };
    const keys = Object.keys(next);
    if (previousOptions && Object.is(value, previousValue) && keys.length === Object.keys(previousOptions).length && keys.every((key) => Object.hasOwn(previousOptions, key) && Object.is(next[key], previousOptions[key]))) return;

    const current = ++revision;
    previousValue = value;
    previousOptions = next;
    try {
      let ready;
      if (!instance) {
        const { createInstance } = await import("./index.mjs");
        if (current !== revision) return;
        instance = createInstance(host, value, next);
        ready = instance.ready;
      } else {
        ready = instance.update(value, next);
      }
      const rendered = await ready;
      if (current !== revision) return;
      if (!rendered) throw new Error("The viewer could not render this input. See the message in its container.");
    } catch (error) {
      if (current !== revision) return;
      if (callbacks.onError) callbacks.onError(error);
      else console.error(error);
      return;
    }
    callbacks.onReady?.(instance);
  }

  return {
    get instance() {
      return instance;
    },
    update,
    destroy() {
      if (disposed) return;
      disposed = true;
      revision++;
      instance?.destroy();
      instance = undefined;
    }
  };
}
