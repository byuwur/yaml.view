/*
 * File: pkg/angular.ts
 * Desc: Connects Angular input changes and view lifecycle hooks to the package binding.
 * Deps: @angular/core, ./binding.mjs.
 * Copyright (c) 2026 Andrés Trujillo [Mateus] @byUwUr
 */

import type { OnChanges, OnDestroy } from "@angular/core";
import { afterNextRender, Component, ElementRef, EventEmitter, inject, Input, Output } from "@angular/core";
import type { Instance, Options, Value } from "./binding.mjs";
import { bindView } from "./binding.mjs";

@Component({ selector: "YAMLview, by-yaml-view", standalone: true, template: "" })
export class YAMLview implements OnChanges, OnDestroy {
  @Input() value?: Value;
  @Input() options?: Options;
  @Output() readonly ready: EventEmitter<Instance> = new EventEmitter();
  @Output() readonly viewError = new EventEmitter<unknown>();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private binding?: ReturnType<typeof bindView>;

  get instance(): Instance | undefined {
    return this.binding?.instance;
  }

  constructor() {
    afterNextRender(() => {
      this.binding = bindView(this.host.nativeElement, {
        onReady: (instance) => this.ready.emit(instance),
        onError: (error) => this.viewError.emit(error)
      });
      this.ngOnChanges();
    });
  }

  ngOnChanges(): void {
    void this.binding?.update(this.value, this.options);
  }
  ngOnDestroy(): void {
    this.binding?.destroy();
  }
}

export { YAMLview as ViewComponent };
export default YAMLview;
