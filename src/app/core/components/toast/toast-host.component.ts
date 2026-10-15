import { CommonModule } from "@angular/common";
import { Component, inject } from "@angular/core";

import { ToastService } from "./toast.service";

@Component({
  selector: "helios-toast-host",
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (toast.message(); as text) {
      <div
        class="pointer-events-none fixed bottom-6 left-1/2 z-[100] max-w-md -translate-x-1/2 rounded-lg bg-slate-900/90 px-4 py-3 text-center text-sm font-medium text-white shadow-lg backdrop-blur-sm"
        role="status"
        aria-live="polite"
      >
        {{ text }}
      </div>
    }
  `,
})
export class ToastHostComponent {
  readonly toast = inject(ToastService);
}
