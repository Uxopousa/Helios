import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MissionMap } from "../mission-map/mission-map";

import { MissionEditor } from "./mission-editor";

@Component({ selector: "app-mission-map", template: "" })
class MissionMapStub {}

describe("MissionEditor", () => {
  let component: MissionEditor;
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
      providers: [provideRouter([])],
    })
      .overrideComponent(MissionEditor, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(MissionEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("minimizes and reopens the configuration without losing unfinished input", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const width = element.querySelector<HTMLInputElement>("#survey-width")!;
    width.value = "80";
    width.dispatchEvent(new Event("input"));

    const toggle = element.querySelector<HTMLButtonElement>(
      'button[aria-controls="mission-configuration-panel"]',
    )!;
    toggle.click();
    await fixture.whenStable();
    expect(component.configurationMinimized()).toBe(true);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(
      element.querySelector<HTMLElement>(
        "#mission-configuration-panel .floating-panel",
      )!.inert,
    ).toBe(true);

    toggle.click();
    await fixture.whenStable();
    expect(component.configurationMinimized()).toBe(false);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(
      element.querySelector<HTMLElement>(
        "#mission-configuration-panel .floating-panel",
      )!.inert,
    ).toBe(false);
    expect(
      element.querySelector<HTMLInputElement>("#survey-width")!.value,
    ).toBe("80");
  });

  it("captures the rectangular fields and rejects invalid values", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const nameInput = element.querySelector<HTMLInputElement>("#mission-name");
    if (!nameInput) throw new Error("Mission name input was not rendered.");
    nameInput.value = RECTANGULAR_MISSION_SEED.name;
    nameInput.dispatchEvent(new Event("input"));

    const { type, name, ...survey } = RECTANGULAR_MISSION_SEED;
    expect(type).toBe("rectangular");
    expect(nameInput.value).toBe(name);
    for (const [field, value] of Object.entries(survey)) {
      const input = element.querySelector<HTMLInputElement>(`#survey-${field}`);
      if (!input) throw new Error(`Missing survey field: ${field}`);
      input.value = String(value);
      input.dispatchEvent(new Event("input"));
    }
    await fixture.whenStable();
    expect(component.missionName.value).toBe(RECTANGULAR_MISSION_SEED.name);
    expect(component.surveyParams()).toEqual(survey);

    const width = element.querySelector<HTMLInputElement>("#survey-width");
    if (!width) throw new Error("Width input was not rendered.");
    width.value = "0";
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(component.surveyParams()).toBeUndefined();
  });

  it("preserves unfinished input when switching tabs", async () => {
    const element = fixture.nativeElement as HTMLElement;
    const width = element.querySelector<HTMLInputElement>("#survey-width");
    if (!width) throw new Error("Width input was not rendered.");
    width.value = "80";
    width.dispatchEvent(new Event("input"));
    expect(component.surveyParams()).toBeUndefined();

    const tabs = element.querySelectorAll<HTMLButtonElement>("[role='tab']");
    tabs[1].click();
    await fixture.whenStable();
    expect(component.selectedTabId).toBe("items");
    tabs[0].click();
    await fixture.whenStable();
    expect(component.selectedTabId).toBe("configurar");

    expect(
      element.querySelector<HTMLInputElement>("#survey-width")?.valueAsNumber,
    ).toBe(80);
  });
});
