import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FloatingPanel } from "./floating-panel";

describe("FloatingPanel", () => {
  let component: FloatingPanel;
  let fixture: ComponentFixture<FloatingPanel>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FloatingPanel],
    }).compileComponents();

    fixture = TestBed.createComponent(FloatingPanel);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("leaves dragging and minimization disabled by default", () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.classList.contains("cdk-drag-disabled")).toBe(true);
    expect(element.querySelector("[cdkDragHandle]")).toBeNull();
    expect(element.querySelector("button")).toBeNull();
  });

  it("minimizes from its button even when dragging is disabled", async () => {
    fixture.componentRef.setInput("minimizable", true);
    await fixture.whenStable();
    const changed = vi.fn();
    component.minimized.subscribe(changed);
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector("[cdkDragHandle]")).toBeNull();
    element
      .querySelector<HTMLButtonElement>('button[aria-label="Minimizar panel"]')!
      .click();
    await fixture.whenStable();
    expect(component.minimized()).toBe(true);
    expect(changed).toHaveBeenCalledWith(true);
    expect(
      element.querySelector<HTMLElement>(".floating-panel")!.style.visibility,
    ).toBe("hidden");
  });

  it("animates towards its button and back to the panel position", async () => {
    const surface = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLElement>(".floating-panel")!;
    const target = document.createElement("button");
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(
      new DOMRect(300, 100, 200, 400),
    );
    vi.spyOn(target, "getBoundingClientRect").mockReturnValue(
      new DOMRect(20, 20, 40, 40),
    );
    const animation = {
      cancel: vi.fn(),
      onfinish: undefined as (() => void) | undefined,
    };
    const animate = vi.fn(() => animation);
    Object.defineProperty(surface, "animate", {
      value: animate,
      configurable: true,
    });
    fixture.componentRef.setInput("minimizable", true);
    fixture.componentRef.setInput("minimizeTarget", target);
    await fixture.whenStable();

    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('button[aria-label="Minimizar panel"]')!
      .click();
    await fixture.whenStable();
    const collapsed = {
      transform: "translate(-360px, -260px) scale(0.2, 0.1)",
      opacity: 0,
    };
    expect(animate.mock.calls[0]).toEqual([
      [{ transform: "none", opacity: 1 }, collapsed],
      { duration: 240, easing: "ease-in-out", fill: "both" },
    ]);
    animation.onfinish?.();
    expect(surface.style.visibility).toBe("hidden");

    component.minimized.set(false);
    await fixture.whenStable();
    expect(animate.mock.calls[1]).toEqual([
      [collapsed, { transform: "none", opacity: 1 }],
      { duration: 240, easing: "ease-in-out", fill: "both" },
    ]);
    animation.onfinish?.();
    expect(surface.style.visibility).toBe("visible");
  });
});
