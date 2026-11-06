import { Component, input } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MissionEditorState } from "../../services/mission-editor-state/mission-editor-state";
import { MissionParams } from "../../services/mission-service/mission-models";

import { MissionCreationStepper } from "./mission-creation-stepper";
import { MissionValidationStep } from "./mission-validation-step/mission-validation-step";

@Component({ selector: "app-mission-validation-step", template: "" })
class MissionValidationStepStub {
  readonly params = input.required<MissionParams>();
}

describe("MissionCreationStepper", () => {
  let component: MissionCreationStepper;
  let fixture: ComponentFixture<MissionCreationStepper>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionCreationStepper],
    })
      .overrideComponent(MissionCreationStepper, {
        remove: { imports: [MissionValidationStep] },
        add: { imports: [MissionValidationStepStub] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(MissionCreationStepper);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("keeps the map state independent for each stepper instance", async () => {
    const mission = component.missionService.createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    component.mapService.setMission(mission);
    component.mapService.setRectangularArea(RECTANGULAR_MISSION_SEED);
    const path = component.mapService.path();
    const area = component.mapService.area();
    expect(path.length).toBeGreaterThan(0);
    expect(area.length).toBeGreaterThan(0);

    const otherFixture = TestBed.createComponent(MissionCreationStepper);
    await otherFixture.whenStable();
    const otherService = otherFixture.componentInstance.mapService;

    expect(otherService).not.toBe(component.mapService);
    expect(otherService.path()).toEqual([]);
    expect(otherService.area()).toEqual([]);
    otherService.clearPath();
    expect(component.mapService.path()).toEqual(path);
    expect(component.mapService.area()).toEqual(area);
  });

  it("transfers the previewed mission only when Editar is clicked and keeps saving disabled", async () => {
    const state = TestBed.inject(MissionEditorState);
    const editRequested = vi.fn();
    component.editRequested.subscribe(editRequested);
    const click = async (label: string): Promise<void> => {
      const button = Array.from(
        (
          fixture.nativeElement as HTMLElement
        ).querySelectorAll<HTMLButtonElement>("button"),
      ).find((button) => button.textContent?.trim().includes(label));
      if (!button) throw new Error(`Missing button: ${label}`);
      button.click();
      await fixture.whenStable();
    };

    await click("Survey rectangular");
    await click("Siguiente");
    await click("Rellenar ejemplo");
    await click("Siguiente");
    expect(component.mapService.path().length).toBeGreaterThan(0);
    expect(state.mission()).toBeUndefined();

    const saveButton = Array.from(
      (
        fixture.nativeElement as HTMLElement
      ).querySelectorAll<HTMLButtonElement>("button"),
    ).find((button) => button.textContent?.trim() === "Guardar misión");
    expect(saveButton?.disabled).toBe(true);
    await click("Guardar misión");
    expect(state.mission()).toBeUndefined();
    expect(editRequested).not.toHaveBeenCalled();

    await click("Editar");
    expect(state.params()).toEqual(RECTANGULAR_MISSION_SEED);
    expect(state.mission()).toEqual(
      component.missionService.createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
    );
    expect(state.selectedItem()).toBeUndefined();
    expect(editRequested).toHaveBeenCalledOnce();
  });
});
