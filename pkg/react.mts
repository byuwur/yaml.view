"use client";
/*
 * File: pkg/react.mts
 * Desc: Connects React props and component lifecycle hooks to the package binding.
 * Deps: react, ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { HTMLAttributes, ReactElement } from "react";
import { createElement, useEffect, useRef } from "react";
import type { Binding, Callbacks, ViewProps } from "./binding.mjs";
import { bindView } from "./binding.mjs";

export type Props = ViewProps & Omit<HTMLAttributes<HTMLDivElement>, keyof ViewProps | "children" | "dangerouslySetInnerHTML">;

export default function YAMLview({ value, options, onReady, onError, ...attributes }: Props): ReactElement {
  const host = useRef<HTMLDivElement>(null);
  const binding = useRef<Binding | null>(null);
  const callbacks = useRef<Callbacks>({});

  useEffect(() => {
    binding.current = bindView(host.current!, callbacks.current);
    return () => {
      binding.current?.destroy();
      binding.current = null;
    };
  }, []);

  useEffect(() => {
    Object.assign(callbacks.current, { onReady, onError });
    void binding.current?.update(value, options);
  });

  return createElement("div", { ...attributes, ref: host });
}
