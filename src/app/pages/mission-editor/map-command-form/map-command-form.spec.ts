import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  MissionCommandID,
  MissionItemForm,
  MissionItem,
  MissionCommandParams,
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

  async function showCommand(
    commandID: MissionCommandID,
    params: Partial<MissionCommandParams> = {},
  ): Promise<MissionItem> {
    const item: MissionItem = {
      seq: 1,
      systemID: 1,
      componentID: 1,
      commandID,
      params: {
        "1": 0,
        "2": 0,
        "3": 0,
        "4": 0,
        "5": 0,
        "6": 0,
        "7": 0,
        ...params,
      },
    };
    const command = new MissionService().buildMissionItem(item)!;
    fixture.componentRef.setInput("definition", command.getFormValues());
    await fixture.whenStable();
    return item;
  }

  it("requests recording status only when enabled with a positive frequency", async () => {
    await showCommand(MissionCommandID.VIDEO_START_CAPTURE);
    const element = fixture.nativeElement as HTMLElement;
    const checkbox = element.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    )!;
    const frequency = () =>
      element.querySelector<HTMLInputElement>("#waypoint-test-2");
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    expect(checkbox.checked).toBe(false);
    expect(frequency()).toBeNull();
    checkbox.click();
    await fixture.whenStable();
    expect(frequency()!.value).toBe("");
    expect(frequency()!.required).toBe(true);
    expect(fixture.componentInstance.form.valid).toBe(false);
    expect(changed).not.toHaveBeenCalled();
    for (const value of ["0", "-1"]) {
      frequency()!.value = value;
      frequency()!.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(fixture.componentInstance.form.valid).toBe(false);
      expect(checkbox.checked).toBe(true);
      expect(changed).not.toHaveBeenCalled();
    }
    frequency()!.value = "0.5";
    frequency()!.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(changed).toHaveBeenLastCalledWith({ "1": 0, "2": 0.5, "3": 0 });
    checkbox.click();
    await fixture.whenStable();
    expect(frequency()).toBeNull();
    expect(changed).toHaveBeenLastCalledWith({ "1": 0, "2": 0, "3": 0 });
  });

  it("shows a loaded recording status frequency and can disable it", async () => {
    await showCommand(MissionCommandID.VIDEO_START_CAPTURE, { "2": 2 });
    const element = fixture.nativeElement as HTMLElement;
    const checkbox = element.querySelector<HTMLInputElement>(
      'input[type="checkbox"]',
    )!;
    expect(checkbox.checked).toBe(true);
    expect(
      element.querySelector<HTMLInputElement>("#waypoint-test-2")!.value,
    ).toBe("2");
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    checkbox.click();
    await fixture.whenStable();
    expect(element.querySelector("#waypoint-test-2")).toBeNull();
    expect(changed).toHaveBeenLastCalledWith({ "1": 0, "2": 0, "3": 0 });
  });

  it("edits ground speed without exposing its type and validates special values", async () => {
    const item = await showCommand(MissionCommandID.CHANGE_SPEED, {
      "1": 1,
      "2": 5,
      "3": -1,
      "4": 77,
    });
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    expect(
      (fixture.nativeElement as HTMLElement).querySelector("#waypoint-test-1"),
    ).toBeNull();
    fixture.componentInstance.form.controls["2"].setValue(6);
    expect(changed).toHaveBeenLastCalledWith({ "2": 6, "3": -1 });
    expect(item.params["1"]).toBe(1);
    changed.mockClear();
    fixture.componentInstance.form.controls["2"].setValue(-1.5);
    expect(changed).not.toHaveBeenCalled();
    fixture.componentInstance.setFieldMode(
      fixture.componentInstance.definition().fields[0],
      "-2",
    );
    expect(changed).toHaveBeenLastCalledWith({ "2": -2, "3": -1 });
    fixture.componentInstance.form.controls["3"].setValue(101);
    expect(fixture.componentInstance.form.valid).toBe(false);
  });

  it.each([
    {
      commandID: MissionCommandID.CHANGE_SPEED,
      parameter: "2",
      preset: -1,
      custom: 8,
      invalid: -1,
    },
    {
      commandID: MissionCommandID.CHANGE_SPEED,
      parameter: "3",
      preset: -2,
      custom: 60,
      invalid: -2,
    },
    {
      commandID: MissionCommandID.IMAGE_START_CAPTURE,
      parameter: "3",
      preset: 0,
      custom: 5,
      invalid: 0,
    },
    {
      commandID: MissionCommandID.IMAGE_STOP_CAPTURE,
      parameter: "1",
      preset: 0,
      custom: 12,
      invalid: 0,
    },
    {
      commandID: MissionCommandID.VIDEO_START_CAPTURE,
      parameter: "1",
      preset: 0,
      custom: 2,
      invalid: 0,
    },
    {
      commandID: MissionCommandID.LAND,
      parameter: "1",
      preset: 0,
      custom: 30,
      invalid: 0,
    },
    {
      commandID: MissionCommandID.GIMBAL_PITCHYAW,
      parameter: "7",
      preset: 0,
      custom: 3,
      invalid: 0,
    },
  ])(
    "loads and selects named modes for command $commandID parameter $parameter",
    async ({ commandID, parameter, preset, custom, invalid }) => {
      await showCommand(commandID, {
        "1": commandID === MissionCommandID.CHANGE_SPEED ? 1 : 0,
        [parameter]: preset,
      });
      const element = fixture.nativeElement as HTMLElement;
      const mode = element.querySelector<HTMLSelectElement>(
        `#waypoint-test-${parameter}-mode`,
      )!;
      const input = () =>
        element.querySelector<HTMLInputElement>(`#waypoint-test-${parameter}`);
      const changed = vi.fn();
      fixture.componentInstance.paramsChanged.subscribe(changed);
      expect(mode.value).toBe(String(preset));
      expect(mode.selectedOptions[0].textContent).not.toBe(String(preset));
      expect(input()).toBeNull();
      mode.value = "custom";
      mode.dispatchEvent(new Event("change"));
      await fixture.whenStable();
      expect(input()!.value).toBe("");
      expect(input()!.required).toBe(true);
      expect(changed).not.toHaveBeenCalled();
      input()!.value = String(invalid);
      input()!.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(input()!.getAttribute("aria-invalid")).toBe("true");
      expect(changed).not.toHaveBeenCalled();
      input()!.value = String(custom);
      input()!.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({ [parameter]: custom }),
      );
      mode.value = String(preset);
      mode.dispatchEvent(new Event("change"));
      await fixture.whenStable();
      expect(input()).toBeNull();
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({ [parameter]: preset }),
      );
    },
  );

  it("combines and clears gimbal flags without overwriting the other parameters", async () => {
    await showCommand(MissionCommandID.GIMBAL_PITCHYAW, {
      "1": NaN,
      "2": NaN,
      "3": NaN,
      "4": NaN,
      "5": 24,
      "6": 77,
    });
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    const labels = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll("label"),
    );
    const pitch = labels
      .find((label) => label.textContent?.trim() === "Bloquear inclinación")!
      .querySelector<HTMLInputElement>("input")!;
    expect(pitch.checked).toBe(true);
    labels
      .find((label) => label.textContent?.trim() === "Referencia automática")!
      .querySelector<HTMLInputElement>("input")!
      .click();
    await fixture.whenStable();
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll("button"),
    )
      .find((button) => button.textContent?.trim() === "Norte")!
      .click();
    pitch.click();
    expect(fixture.componentInstance.form.controls["5"].value).toBe(80);
    expect(changed).toHaveBeenLastCalledWith({
      "1": NaN,
      "2": NaN,
      "3": NaN,
      "4": NaN,
      "5": 80,
      "7": 0,
    });
    expect(
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        "#waypoint-test-1",
      )!.value,
    ).toBe("");
  });

  it.each([0, 16, 32, 64])(
    "loads reference flags %i and switches exclusively without losing other flags",
    async (reference) => {
      await showCommand(MissionCommandID.GIMBAL_PITCHYAW, {
        "5": reference | 132,
      });
      const element = fixture.nativeElement as HTMLElement;
      const automatic = () =>
        Array.from(element.querySelectorAll("label"))
          .find(
            (label) => label.textContent?.trim() === "Referencia automática",
          )!
          .querySelector<HTMLInputElement>("input")!;
      const choice = () =>
        element.querySelector('[aria-label="Referencia de orientación"]');
      expect(automatic().checked).toBe(reference === 0 || reference === 16);
      expect(!!choice()).toBe(!automatic().checked);
      if (automatic().checked) {
        automatic().click();
        await fixture.whenStable();
      }
      expect(
        Array.from(element.querySelectorAll("label")).some(
          (label) => label.textContent?.trim() === "Bloquear orientación",
        ),
      ).toBe(false);
      const buttons = choice()!.querySelectorAll<HTMLButtonElement>("button");
      buttons[1].click();
      await fixture.whenStable();
      expect(buttons[1].getAttribute("aria-pressed")).toBe("true");
      expect(fixture.componentInstance.form.controls["5"].value).toBe(
        (reference & 16) | 132 | 64,
      );
      buttons[0].click();
      expect(fixture.componentInstance.form.controls["5"].value).toBe(
        (reference & 16) | 132 | 32,
      );
      automatic().click();
      await fixture.whenStable();
      expect(choice()).toBeNull();
      expect(fixture.componentInstance.form.controls["5"].value).toBe(
        (reference & 16) | 132,
      );
      expect(
        Array.from(element.querySelectorAll("label")).some(
          (label) => label.textContent?.trim() === "Bloquear orientación",
        ),
      ).toBe(true);
    },
  );

  it.each([128, 256, 512])(
    "hides reporting and RC options while preserving loaded flag %i",
    async (flag) => {
      await showCommand(MissionCommandID.GIMBAL_PITCHYAW, { "5": flag });
      const labels = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll("label"),
      );
      expect(
        labels.some(
          (label) =>
            label.textContent?.includes("(informativo)") ||
            label.textContent?.includes("Control RC"),
        ),
      ).toBe(false);
      expect(fixture.componentInstance.form.valid).toBe(true);
      const changed = vi.fn();
      fixture.componentInstance.paramsChanged.subscribe(changed);
      labels
        .find((label) => label.textContent?.trim() === "Bloquear orientación")!
        .querySelector<HTMLInputElement>("input")!
        .click();
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({ "5": flag | 16 }),
      );
    },
  );

  it("emits field values for domain validation and presents errors without resetting the draft", async () => {
    await showCommand(MissionCommandID.IMAGE_START_CAPTURE, { "3": 1, "4": 1 });
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    const count = (
      fixture.nativeElement as HTMLElement
    ).querySelector<HTMLInputElement>("#waypoint-test-3")!;
    count.value = "1";
    count.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(changed).toHaveBeenCalledWith({ "1": 0, "2": 0, "3": 1, "4": 1 });
    fixture.componentRef.setInput(
      "error",
      "La combinación de parámetros no es válida.",
    );
    await fixture.whenStable();
    expect(count.valueAsNumber).toBe(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "La combinación de parámetros no es válida",
    );
    fixture.componentInstance.form.controls["2"].setValue(3);
    expect(changed).toHaveBeenCalledWith({ "1": 0, "2": 3, "3": 1, "4": 1 });
    changed.mockClear();
    fixture.componentInstance.form.controls["1"].setValue(1.5);
    expect(
      fixture.componentInstance.form.controls["1"].hasError("integer"),
    ).toBe(true);
    expect(changed).not.toHaveBeenCalled();
  });

  it("keeps an optional select unset as NaN and describes RTL without inputs", async () => {
    await showCommand(MissionCommandID.LOITER_TIME, { "4": NaN });
    const changed = vi.fn();
    fixture.componentInstance.paramsChanged.subscribe(changed);
    fixture.componentInstance.form.controls["1"].setValue(5);
    expect(changed).toHaveBeenCalledWith({
      "1": 5,
      "2": 0,
      "3": 0,
      "4": NaN,
      "5": 0,
      "6": 0,
      "7": 0,
    });
    await showCommand(MissionCommandID.RTL);
    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll("input, select"),
    ).toHaveLength(0);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "no tiene parámetros editables",
    );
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
