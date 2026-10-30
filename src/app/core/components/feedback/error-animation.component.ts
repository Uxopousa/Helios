import { Component } from "@angular/core";

@Component({
  selector: "helios-error-animation",
  standalone: true,
  template: `
    <div
      class="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600 animate-[helios-feedback-error-shake_520ms_ease-out]"
      aria-hidden="true"
    >
      <svg class="h-9 w-9" viewBox="0 0 24 24" fill="none">
        <path
          class="animate-[helios-feedback-draw_420ms_ease-out_140ms_both]"
          d="M7 7L17 17"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          pathLength="1"
        />
        <path
          class="animate-[helios-feedback-draw_420ms_ease-out_320ms_both]"
          d="M17 7L7 17"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          pathLength="1"
        />
      </svg>
    </div>
  `,
})
export class ErrorAnimationComponent {}
