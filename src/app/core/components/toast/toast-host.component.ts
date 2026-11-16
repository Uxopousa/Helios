import { NgClass } from "@angular/common";
import { computed, inject, Component } from "@angular/core";

import { ToastService, ToastVariant } from "./toast.service";

const TOAST_APPEARANCES: Record<
  Exclude<ToastVariant, "default">,
  { classes: string; icon: string }
> = {
  success: {
    classes: "border-emerald-400 bg-emerald-950 text-emerald-50",
    icon: "url('/assets/icons/material/check_circle.svg')",
  },
  error: {
    classes: "border-red-400 bg-red-950 text-red-50",
    icon: "url('/assets/icons/material/info.svg')",
  },
  warning: {
    classes: "border-amber-400 bg-amber-950 text-amber-50",
    icon: "url('/assets/icons/material/info.svg')",
  },
};

@Component({
  selector: "helios-toast-host",
  standalone: true,
  imports: [NgClass],
  template: `
    @if (toast.message(); as text) {
      @if (appearance(); as appearance) {
        <div
          class="pointer-events-none fixed inset-x-4 bottom-6 z-[100] mx-auto flex max-w-lg items-center gap-3 rounded-xl border-2 px-5 py-4 text-base font-semibold shadow-2xl"
          [ngClass]="appearance.classes"
          [attr.role]="toast.variant() === 'success' ? 'status' : 'alert'"
        >
          <span
            class="material-icon text-3xl"
            [style.--icon-url]="appearance.icon"
            aria-hidden="true"
          ></span>
          <span>{{ text }}</span>
        </div>
      } @else {
        <div
          class="pointer-events-none fixed bottom-6 left-1/2 z-[100] max-w-md -translate-x-1/2 rounded-lg bg-slate-900/90 px-4 py-3 text-center text-sm font-medium text-white shadow-lg backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          {{ text }}
        </div>
      }
    }
  `,
})
export class ToastHostComponent {
  readonly toast = inject(ToastService);
  readonly appearance = computed(() => {
    const variant = this.toast.variant();
    return variant === "default" ? undefined : TOAST_APPEARANCES[variant];
  });
}
