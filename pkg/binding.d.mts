/*
 * File: pkg/binding.d.mts
 * Desc: Defines the binding lifecycle, component props and callback types.
 * Deps: ./index.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { Instance, Options, Value } from "./index.mjs";
export type { Instance, Options, Value };

export interface ViewProps {
  value?: Value;
  options?: Options;
  onReady?: (instance: Instance) => void;
  onError?: (error: unknown) => void;
}

export type Callbacks = Pick<ViewProps, "onReady" | "onError">;

export interface Binding {
  readonly instance: Instance | undefined;
  update(value: Value | undefined, options?: Options): Promise<void>;
  destroy(): void;
}

export function bindView(host: HTMLElement, callbacks?: Callbacks): Binding;
