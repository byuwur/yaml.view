/*
 * File: pkg/element.mts
 * Desc: Implements the custom element and its mount and disconnect lifecycle.
 * Deps: ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { Binding, Instance, Options, Value } from "./binding.mjs";
import { bindView } from "./binding.mjs";

type ViewEvents = HTMLElementEventMap & {
  ready: CustomEvent<Instance>;
  "view-error": CustomEvent<unknown>;
};

export interface ViewElement extends HTMLElement {
  value: Value | undefined;
  options: Options | undefined;
  readonly instance: Instance | undefined;
  addEventListener<K extends keyof ViewEvents>(type: K, listener: (this: HTMLElement, event: ViewEvents[K]) => void, options?: boolean | AddEventListenerOptions): void;
  addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions): void;
}

export const YAMLview = "by-yaml-view";

declare global {
  interface HTMLElementTagNameMap {
    [YAMLview]: ViewElement;
  }
}

export function defineElement(tagName: string = YAMLview): new () => ViewElement {
  const registry = globalThis.customElements;
  if (!registry) throw new Error("Call defineElement() in a browser with Custom Elements support.");
  const installed = registry.get(tagName);
  if (installed) return installed as new () => ViewElement;

  class Element extends HTMLElement {
    static observedAttributes = ["value"];
    #value?: Value;
    #options?: Options;
    #binding?: Binding;

    get instance() {
      return this.#binding?.instance;
    }
    get value() {
      return this.#value;
    }
    set value(value) {
      this.#value = value;
      this.#update();
    }
    get options() {
      return this.#options;
    }
    set options(value) {
      this.#options = value;
      this.#update();
    }

    #update() {
      void this.#binding?.update(this.value, this.options);
    }

    attributeChangedCallback(_name: string, previous: string | null, value: string | null) {
      if (previous !== value && !Object.hasOwn(this, "value")) Reflect.set(this, "value", value ?? undefined);
    }

    connectedCallback() {
      // Replay properties assigned before the browser upgraded the element.
      for (const key of ["value", "options"] as const) {
        if (!Object.hasOwn(this, key)) continue;
        const value = this[key];
        Reflect.deleteProperty(this, key);
        Reflect.set(this, key, value);
      }
      this.#binding = bindView(this, {
        onReady: (detail) => this.dispatchEvent(new CustomEvent("ready", { detail })),
        onError: (detail) => this.dispatchEvent(new CustomEvent("view-error", { detail }))
      });
      this.#update();
    }

    disconnectedCallback() {
      this.#binding?.destroy();
      this.#binding = undefined;
    }
  }

  registry.define(tagName, Element);
  return Element as new () => ViewElement;
}
