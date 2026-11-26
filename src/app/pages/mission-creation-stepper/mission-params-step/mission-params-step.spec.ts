import { TestBed } from "@angular/core/testing";
import { By } from "@angular/platform-browser";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PolygonSurveyForm } from "./forms/polygon-survey-form";
import { MissionParamsStep } from "./mission-params-step";

describe("MissionParamsStep polygon settings", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionParamsStep],
    }).compileComponents();
  });

  it("passes initial settings to the form and forwards its changes", () => {
    const fixture = TestBed.createComponent(MissionParamsStep);
    const initialSettings = {
      orientation: 45,
      altitude: 50,
      spacing: 20,
      speed: 5,
    };
    fixture.componentRef.setInput("selectedTemplate", "polygon");
    fixture.componentRef.setInput("initialPolygonSettings", initialSettings);
    fixture.detectChanges();

    const form = fixture.debugElement.query(By.directive(PolygonSurveyForm))
      .componentInstance as PolygonSurveyForm;
    const settingsChanged = vi.fn();
    fixture.componentInstance.polygonSettingsChanged.subscribe(settingsChanged);

    expect(form.form.getRawValue()).toEqual(initialSettings);

    form.form.controls.orientation.setValue(90);

    expect(settingsChanged).toHaveBeenLastCalledWith({
      ...initialSettings,
      orientation: 90,
    });
  });

  it("starts drawing when there is no polygon", () => {
    const fixture = TestBed.createComponent(MissionParamsStep);
    fixture.componentRef.setInput("selectedTemplate", "polygon");
    const drawingRequested = vi.fn();
    fixture.componentInstance.polygonDrawingRequested.subscribe(
      drawingRequested,
    );
    fixture.detectChanges();

    const drawButton = Array.from(
      (
        fixture.nativeElement as HTMLElement
      ).querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Dibujar área"));
    drawButton?.click();

    expect(drawingRequested).toHaveBeenCalledOnce();
  });

  it("starts redrawing an existing polygon without confirmation", () => {
    const fixture = TestBed.createComponent(MissionParamsStep);
    fixture.componentRef.setInput("selectedTemplate", "polygon");
    fixture.componentRef.setInput("hasPolygon", true);
    fixture.componentRef.setInput("takeoffPosition", {
      latitude: 42,
      longitude: -1,
    });
    const drawingRequested = vi.fn();
    fixture.componentInstance.polygonDrawingRequested.subscribe(
      drawingRequested,
    );
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const buttonNamed = (label: string) =>
      Array.from(root.querySelectorAll<HTMLButtonElement>("button")).find(
        (button) => button.textContent?.includes(label),
      );

    buttonNamed("Redibujar área")?.click();
    expect(drawingRequested).toHaveBeenCalledOnce();
  });
});
