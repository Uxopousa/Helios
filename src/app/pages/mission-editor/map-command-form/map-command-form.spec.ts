import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  MissionCommandID,
  MissionItemForm,
} from "../../../services/mission-service/mission-models";
import { MissionService } from "../../../services/mission-service/mission-service";

import { MapCommandForm } from "./map-command-form";

describe("MapCommandForm", () => {
  let fixture: ComponentFixture<MapCommandForm>;
  let definition: MissionItemForm;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MapCommandForm],
    }).compileComponents();
    definition = new MissionService()
      .buildMissionItem({
        seq: 2,
        systemID: 1,
        componentID: 1,
        commandID: MissionCommandID.WAYPOINT,
        params: {
          "1": 0,
          "2": 3,
          "3": -4,
          "4": NaN,
          "5": 42.5,
          "6": -1.5,
          "7": -10,
        },
      })!
      .getFormValues();
    fixture = TestBed.createComponent(MapCommandForm);
    fixture.componentRef.setInput("definition", definition);
    fixture.componentRef.setInput("idPrefix", "waypoint-test");
    await fixture.whenStable();
  });

  it("renders factory fields with associated labels, units and an empty unset orientation", () => {
    const element = fixture.nativeElement as HTMLElement;
    const inputs = element.querySelectorAll<HTMLInputElement>("input");
    expect(inputs).toHaveLength(7);
    expect(
      element
        .querySelector('label[for="waypoint-test-5"]')
        ?.textContent?.replace(/\s+/g, " "),
    ).toContain("Latitud (°)");
    expect(inputs[4].valueAsNumber).toBe(42.5);
    expect(inputs[5].valueAsNumber).toBe(-1.5);
    expect(inputs[3].value).toBe("");
    expect(inputs[3].placeholder).toBe("Sin especificar");
    expect(inputs[3].required).toBe(false);
    expect(inputs[4].required).toBe(true);
    expect(inputs[4].min).toBe("-90");
    expect(inputs[4].max).toBe("90");
    expect(Number(inputs[4].step)).toBe(0.00001);
    expect(Number(inputs[5].step)).toBe(0.00001);
    expect(fixture.componentInstance.form.valid).toBe(true);
  });

  it("validates required, range and finite values without modifying the definition", async () => {
    const input = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLInputElement>("#waypoint-test-5")!;
    input.value = "91";
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const errorId = input.getAttribute("aria-describedby")!;
    expect(
      (fixture.nativeElement as HTMLElement).querySelector("#" + errorId)
        ?.textContent,
    ).toContain("90");
    input.value = "";
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(
      fixture.componentInstance.form.controls["5"].hasError("required"),
    ).toBe(true);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "Este campo es obligatorio",
    );
    const form = fixture.componentInstance.form;
    form.controls["5"].setValue(42);
    form.controls["2"].setValue(-1);
    expect(form.controls["2"].hasError("min")).toBe(true);
    form.controls["7"].setValue(Infinity);
    expect(form.controls["7"].hasError("finiteNumber")).toBe(true);
    expect(form.controls["4"].valid).toBe(true);
    expect(
      definition.fields.find((field) => field.parameter === "5")!.value,
    ).toBe(42.5);
  });

  it("emits only valid values and maps empty optional orientation to NaN", () => {
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    const form = fixture.componentInstance.form;
    form.controls["5"].setValue(91);
    expect(changed).not.toHaveBeenCalled();
    form.controls["5"].setValue(42);
    expect(changed).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith({
      "1": 0,
      "2": 3,
      "3": -4,
      "4": NaN,
      "5": 42,
      "6": -1.5,
      "7": -10,
    });
  });

  it("keeps controls and dirty state on model feedback without emitting again", async () => {
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    const control = fixture.componentInstance.form.controls["5"];
    control.setValue(42);
    control.markAsDirty();
    fixture.componentRef.setInput("definition", {
      fields: definition.fields.map((field) =>
        field.parameter === "5" ? { ...field, value: 42 } : field,
      ),
    });
    await fixture.whenStable();
    expect(fixture.componentInstance.form.controls["5"]).toBe(control);
    expect(control.value).toBe(42);
    expect(control.dirty).toBe(true);
    expect(changed).toHaveBeenCalledOnce();
  });

  it("removes obsolete controls and clears errors when the fields change", async () => {
    const previous = fixture.componentInstance.form;
    previous.controls["5"].setValue(91);
    previous.controls["5"].markAsDirty();
    fixture.componentRef.setInput("definition", {
      fields: [{ parameter: "7", label: "Altitud", value: 75, unit: "m" }],
    });
    await fixture.whenStable();
    const form = fixture.componentInstance.form;
    expect(form).toBe(previous);
    expect(form.getRawValue()).toEqual({ "7": 75 });
    expect(form.pristine).toBe(true);
    expect(form.valid).toBe(true);
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll("input"),
    ).toHaveLength(1);
  });
});
