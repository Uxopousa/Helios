import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";

import { MissionCreationStepper } from "./mission-creation-stepper";

describe("MissionCreationStepper", () => {
  let component: MissionCreationStepper;
  let fixture: ComponentFixture<MissionCreationStepper>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionCreationStepper],
    }).compileComponents();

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
});
