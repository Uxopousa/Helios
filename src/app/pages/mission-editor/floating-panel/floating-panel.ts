import { CdkDrag, CdkDragHandle } from "@angular/cdk/drag-drop";
import {
  afterRenderEffect,
  effect,
  inject,
  input,
  model,
  viewChild,
  Component,
  ElementRef,
  OnDestroy,
} from "@angular/core";

const VISIBILITY_ANIMATION_DURATION_MS = 240;
const COLLAPSED_FALLBACK_SCALE = 0.95;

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
    this.cancelAnimation();
  }

  private animateVisibility(minimized: boolean, target?: HTMLElement): void {
    const surface = this.surface().nativeElement;
    if (
      typeof surface.animate !== "function" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      this.cancelAnimation();
      applyVisibilityState(surface, minimized);
      return;
    }

    const interruptedFrame = this.animation
      ? readCurrentKeyframe(surface)
      : undefined;
    this.cancelAnimation();

    surface.style.visibility = "visible";
    const panelRect = surface.getBoundingClientRect();
    const targetRect = target?.getBoundingClientRect();
    const collapsed = createCollapsedKeyframe(panelRect, targetRect);
    const expanded = { transform: "none", opacity: 1 };

    const startFrame = interruptedFrame ?? (minimized ? expanded : collapsed);
    const endFrame = minimized ? collapsed : expanded;

    const animation = surface.animate([startFrame, endFrame], {
      duration: VISIBILITY_ANIMATION_DURATION_MS,
      easing: "ease-in-out",
      fill: "both",
    });
    this.animation = animation;
    animation.onfinish = () => {
      if (this.animation !== animation) return;
      applyVisibilityState(surface, minimized);
      this.cancelAnimation();
    };
  }

  private cancelAnimation(): void {
    this.animation?.cancel();
    this.animation = undefined;
  }
}

function readCurrentKeyframe(surface: HTMLElement): Keyframe {
  const current = getComputedStyle(surface);
  return { transform: current.transform, opacity: current.opacity };
}

function createCollapsedKeyframe(
  panelRect: DOMRect,
  targetRect?: DOMRect,
): Keyframe {
  if (!targetRect || !panelRect.width || !panelRect.height)
    return {
      transform: `scale(${COLLAPSED_FALLBACK_SCALE})`,
      opacity: 0,
    };

  return {
    transform: calculateTargetTransform(panelRect, targetRect),
    opacity: 0,
  };
}

function calculateTargetTransform(
  panelRect: DOMRect,
  targetRect: DOMRect,
): string {
  const panelCenterX = panelRect.x + panelRect.width / 2;
  const panelCenterY = panelRect.y + panelRect.height / 2;
  const targetCenterX = targetRect.x + targetRect.width / 2;
  const targetCenterY = targetRect.y + targetRect.height / 2;
  const offsetX = targetCenterX - panelCenterX;
  const offsetY = targetCenterY - panelCenterY;
  const scaleX = targetRect.width / panelRect.width;
  const scaleY = targetRect.height / panelRect.height;
  return `translate(${offsetX}px, ${offsetY}px) scale(${scaleX}, ${scaleY})`;
}

function applyVisibilityState(surface: HTMLElement, minimized: boolean): void {
  surface.style.visibility = minimized ? "hidden" : "visible";
  surface.style.transform = "none";
  surface.style.opacity = minimized ? "0" : "1";
}
