<!--
  File: pkg/YAMLview.svelte
  Desc: Connects Svelte props and component lifecycle hooks to the package binding.
  Deps: ./binding.mjs, Svelte.
  Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
-->

<script>
  import { bindView } from "./binding.mjs";

  let { value, options, onReady, onError, ...attributes } = $props();
  let host;
  let binding;

  export function getInstance() { return binding?.instance; }

  $effect(() => {
    binding = bindView(host, {
      get onReady() { return onReady; },
      get onError() { return onError; }
    });
    return () => binding.destroy();
  });

  $effect(() => { void binding.update(value, options); });
</script>

<div {...attributes} bind:this={host}></div>
