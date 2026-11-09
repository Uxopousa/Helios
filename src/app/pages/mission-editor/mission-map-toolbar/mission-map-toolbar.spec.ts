import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MissionMapToolbar } from "./mission-map-toolbar";

describe("MissionMapToolbar", () => {
  let component: MissionMapToolbar;
  let fixture: ComponentFixture<MissionMapToolbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionMapToolbar],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionMapToolbar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("shows selected tools in orange and disables unavailable undo", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const buttons = element.querySelectorAll("button");
    expect(buttons[0].classList.contains("map-tool-primary")).toBe(false);
    expect(buttons[1].disabled).toBe(true);
    fixture.componentRef.setInput("elementsExpanded", true);
    fixture.componentRef.setInput("itemsExpanded", true);
    fixture.componentRef.setInput("configurationExpanded", true);
    fixture.componentRef.setInput("deletionActive", true);
    await fixture.whenStable();
    for (const index of [0, 2, 3, 6])
      expect(buttons[index].classList.contains("map-tool-primary")).toBe(true);
    const toggled = vi.fn();
    component.deletionToggled.subscribe(toggled);
    buttons[2].click();
    expect(toggled).toHaveBeenCalledOnce();
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
  });

  it("enables undo only when history is available and emits the action", async () => {
    const button = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLButtonElement>('button[aria-label="Deshacer"]')!;
    const undo = vi.fn();
    component.undoRequested.subscribe(undo);
    expect(button.disabled).toBe(true);
    fixture.componentRef.setInput("canUndo", true);
    await fixture.whenStable();
    expect(button.disabled).toBe(false);
    button.click();
    expect(undo).toHaveBeenCalledOnce();
    fixture.componentRef.setInput("canUndo", false);
    await fixture.whenStable();
    expect(button.disabled).toBe(true);
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
