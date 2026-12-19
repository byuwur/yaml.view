/*
 * File: pkg/solid.mts
 * Desc: Connects Solid props and cleanup to the package binding.
 * Deps: solid-js, solid-js/web, ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { JSX } from "solid-js";
import { createComponent, createEffect, mergeProps, onCleanup, onMount, splitProps } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { ViewProps } from "./binding.mjs";
import { bindView } from "./binding.mjs";

export type Props = ViewProps & Omit<JSX.HTMLAttributes<HTMLDivElement>, keyof ViewProps | "ref" | "children" | "innerHTML" | "textContent">;

export default function YAMLview(props: Props): JSX.Element {
  const [local, attributes] = splitProps(props, ["value", "options", "onReady", "onError"]);
  let host!: HTMLDivElement;
  onMount(() => {
    const binding = bindView(host, {
      get onReady() {
        return local.onReady;
      },
      get onError() {
        return local.onError;
      }
    });
    createEffect(() => {
      void binding.update(local.value, local.options);
    });
    onCleanup(() => binding.destroy());
  });
  return createComponent(
    Dynamic,
    mergeProps(attributes, {
      component: "div" as const,
      ref: (element: HTMLDivElement) => {
        host = element;
      }
    })
  );
}
