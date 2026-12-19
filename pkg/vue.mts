/*
 * File: pkg/vue.mts
 * Desc: Connects Vue props and component lifecycle hooks to the package binding.
 * Deps: vue, ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { ComponentPublicInstance, HTMLAttributes } from "vue";
import { defineComponent, h, onBeforeUnmount, onMounted, ref, watchEffect } from "vue";
import type { Binding, Instance, ViewProps } from "./binding.mjs";
import { bindView } from "./binding.mjs";

export type Props = ViewProps & Omit<HTMLAttributes, keyof ViewProps | "innerHTML" | "textContent">;

type ViewComponent = new () => ComponentPublicInstance<Props> & { readonly instance: Instance | undefined };

const YAMLview: ViewComponent = defineComponent({
  name: "YAMLview",
  props: ["value", "options"],
  emits: ["ready", "error"],
  setup(props, { emit, expose }) {
    const host = ref<HTMLDivElement>();
    let binding: Binding | undefined;
    let stop: (() => void) | undefined;
    expose({
      get instance() {
        return binding?.instance;
      }
    });
    onMounted(() => {
      binding = bindView(host.value!, {
        onReady: (instance) => emit("ready", instance),
        onError: (error) => emit("error", error)
      });
      stop = watchEffect(() => {
        void binding?.update(props.value, props.options);
      });
    });
    onBeforeUnmount(() => {
      stop?.();
      binding?.destroy();
    });
    return () => h("div", { ref: host });
  }
}) as unknown as ViewComponent;

export default YAMLview;
