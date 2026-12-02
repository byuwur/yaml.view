import type { Component } from "svelte";
import type { HTMLAttributes } from "svelte/elements";
import type { Instance, ViewProps } from "./binding.mjs";

export type Props = ViewProps & Omit<HTMLAttributes<HTMLDivElement>, keyof ViewProps | "children">;
declare const YAMLview: Component<Props, { getInstance(): Instance | undefined }>;
export default YAMLview;
