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
