import { CdkDrag, CdkDragHandle } from "@angular/cdk/drag-drop";
import {
  afterRenderEffect,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  model,
  OnDestroy,
  viewChild,
} from "@angular/core";

@Component({
  selector: "app-floating-panel",
  imports: [CdkDragHandle],
  host: {
    "role": "region",
    "[style.pointer-events]": "minimizable() && minimized() ? 'none' : null",
  },
  hostDirectives: [{ directive: CdkDrag, inputs: ["cdkDragBoundary"] }],
  templateUrl: "./floating-panel.html",
  styleUrl: "./floating-panel.scss",
})
export class FloatingPanel implements OnDestroy {
  readonly draggable = input(false);
  readonly minimizable = input(false);
  readonly minimizeTarget = input<HTMLElement>();
  readonly minimized = model(false);

  private readonly drag = inject(CdkDrag);
  private readonly surface =
    viewChild.required<ElementRef<HTMLElement>>("surface");
  private animation?: Animation;
  private wasMinimized = false;

  constructor() {
    effect(() => {
      this.drag.disabled =
        !this.draggable() || (this.minimizable() && this.minimized());
    });

    afterRenderEffect(() => {
      const minimized = this.minimizable() && this.minimized();
      const target = this.minimizeTarget();
      if (minimized === this.wasMinimized) return;
      this.wasMinimized = minimized;
      this.animateVisibility(minimized, target);
    });
  }

  ngOnDestroy(): void {
    this.animation?.cancel();
  }

  private animateVisibility(minimized: boolean, target?: HTMLElement): void {
    const surface = this.surface().nativeElement;
    const current = getComputedStyle(surface);
    const interruptedFrame = this.animation
      ? { transform: current.transform, opacity: current.opacity }
      : undefined;
    this.animation?.cancel();
    this.animation = undefined;

    surface.style.visibility = "visible";
    const panelRect = surface.getBoundingClientRect();
    const targetRect = target?.getBoundingClientRect();
    const collapsed =
      targetRect && panelRect.width && panelRect.height
        ? {
            transform: `translate(${targetRect.x + targetRect.width / 2 - panelRect.x - panelRect.width / 2}px, ${targetRect.y + targetRect.height / 2 - panelRect.y - panelRect.height / 2}px) scale(${targetRect.width / panelRect.width}, ${targetRect.height / panelRect.height})`,
            opacity: 0,
          }
        : { transform: "scale(0.95)", opacity: 0 };
    const expanded = { transform: "none", opacity: 1 };
    const finish = (): void => {
      surface.style.visibility = minimized ? "hidden" : "visible";
      // The outer host retains the CDK drag position; only this surface animates.
      surface.style.transform = "none";
      surface.style.opacity = minimized ? "0" : "1";
    };

    if (
      typeof surface.animate !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      finish();
      return;
    }

    // Measure the unscaled surface even when reversing an in-progress animation.
    const animation = surface.animate(
      [
        interruptedFrame ?? (minimized ? expanded : collapsed),
        minimized ? collapsed : expanded,
      ],
      { duration: 240, easing: "ease-in-out", fill: "both" },
    );
    this.animation = animation;
    animation.onfinish = () => {
      if (this.animation !== animation) return;
      finish();
      animation.cancel();
      this.animation = undefined;
    };
  }
}
