import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PolygonSurveyForm } from "./polygon-survey-form";

describe("PolygonSurveyForm", () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PolygonSurveyForm],
    }).compileComponents();
  });

  it("emits settings only after all fields contain valid values", () => {
    const fixture = TestBed.createComponent(PolygonSurveyForm);
    const settingsChanged = vi.fn();
    fixture.componentInstance.settingsChanged.subscribe(settingsChanged);
    fixture.detectChanges();

    fixture.componentInstance.form.controls.orientation.setValue(45);
    fixture.componentInstance.form.controls.altitude.setValue(50);
    fixture.componentInstance.form.controls.spacing.setValue(20);

    expect(settingsChanged).toHaveBeenLastCalledWith(undefined);

    fixture.componentInstance.form.controls.speed.setValue(5);

    expect(settingsChanged).toHaveBeenLastCalledWith({
      orientation: 45,
      altitude: 50,
      spacing: 20,
      speed: 5,
    });
  });

  it("emits undefined when a value is outside its allowed range", () => {
    const fixture = TestBed.createComponent(PolygonSurveyForm);
    const settingsChanged = vi.fn();
    fixture.componentInstance.settingsChanged.subscribe(settingsChanged);
    fixture.detectChanges();
    const { form } = fixture.componentInstance;

    form.controls.orientation.setValue(45);
    form.controls.altitude.setValue(50);
    form.controls.spacing.setValue(20);
    form.controls.speed.setValue(5);
    form.controls.spacing.setValue(0);

    expect(form.invalid).toBe(true);
    expect(settingsChanged).toHaveBeenLastCalledWith(undefined);
  });

  it("applies initial settings without emitting a change", () => {
    const fixture = TestBed.createComponent(PolygonSurveyForm);
    const settingsChanged = vi.fn();
    fixture.componentInstance.settingsChanged.subscribe(settingsChanged);

    fixture.componentRef.setInput("initialSettings", {
      orientation: 45,
      altitude: 50,
      spacing: 20,
      speed: 5,
    });
    fixture.detectChanges();

    expect(fixture.componentInstance.form.getRawValue()).toEqual({
      orientation: 45,
      altitude: 50,
      spacing: 20,
      speed: 5,
    });
    expect(settingsChanged).not.toHaveBeenCalled();
  });

  it("starts drawing directly when there is no polygon to replace", () => {
    const fixture = TestBed.createComponent(PolygonSurveyForm);
    const root = fixture.nativeElement as HTMLElement;
    const drawingRequested = vi.fn();
    fixture.componentRef.setInput("hasTakeoffPosition", true);
    fixture.componentInstance.drawingRequested.subscribe(drawingRequested);
    fixture.detectChanges();

    const drawButton = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Dibujar polígono"));
    expect(drawButton).toBeDefined();
    drawButton?.click();

    expect(drawingRequested).toHaveBeenCalledOnce();
    expect(root.textContent).not.toContain("sustituirá el polígono actual");
  });

  it("requires confirmation before replacing an existing polygon", () => {
    const fixture = TestBed.createComponent(PolygonSurveyForm);
    const root = fixture.nativeElement as HTMLElement;
    const drawingRequested = vi.fn();
    fixture.componentRef.setInput("hasExistingPolygon", true);
    fixture.componentRef.setInput("hasTakeoffPosition", true);
    fixture.componentInstance.drawingRequested.subscribe(drawingRequested);
    fixture.detectChanges();

    const drawButton = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Dibujar polígono"));
    expect(drawButton).toBeDefined();
    drawButton?.click();
    fixture.detectChanges();

    expect(drawingRequested).not.toHaveBeenCalled();
    expect(root.textContent).toContain("sustituirá el polígono actual");

    const cancelButton = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Cancelar"));
    expect(cancelButton).toBeDefined();
    cancelButton?.click();
    fixture.detectChanges();
    expect(drawingRequested).not.toHaveBeenCalled();

    const replacementDrawButton = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Dibujar polígono"));
    expect(replacementDrawButton).toBeDefined();
    replacementDrawButton?.click();
    fixture.detectChanges();

    const continueButton = Array.from(
      root.querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.includes("Continuar"));
    expect(continueButton).toBeDefined();
    continueButton?.click();

    expect(drawingRequested).toHaveBeenCalledOnce();
  });
});
