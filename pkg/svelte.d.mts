/*
 * File: pkg/svelte.d.mts
 * Desc: Declares the Svelte adapter component and its props.
 * Deps: svelte, svelte/elements, ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { Component } from "svelte";
import type { HTMLAttributes } from "svelte/elements";
import type { Instance, ViewProps } from "./binding.mjs";

export type Props = ViewProps & Omit<HTMLAttributes<HTMLDivElement>, keyof ViewProps | "children">;
declare const YAMLview: Component<Props, { getInstance(): Instance | undefined }>;
export default YAMLview;
