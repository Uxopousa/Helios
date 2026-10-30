import { Component } from "@angular/core";

@Component({
  selector: "helios-success-animation",
  standalone: true,
  template: `
    <div
      class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 animate-[helios-feedback-pop_360ms_ease-out]"
      aria-hidden="true"
    >
      <svg class="h-10 w-10" viewBox="0 0 24 24" fill="none">
        <path
          class="animate-[helios-feedback-draw_680ms_ease-out_180ms_both]"
          d="M5 12.5L9.5 17L19 7"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          pathLength="1"
        />
      </svg>
    </div>
  `,
})
export class SuccessAnimationComponent {}
