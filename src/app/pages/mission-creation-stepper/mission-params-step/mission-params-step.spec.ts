import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../../seed/mission-params.seed";
import { MissionService } from "../../../services/mission-service/mission-service";

import { MissionParamsStep } from "./mission-params-step";

describe("MissionParamsStep", () => {
  let component: MissionParamsStep;
  let fixture: ComponentFixture<MissionParamsStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionParamsStep],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionParamsStep);
    fixture.componentRef.setInput("selectedTemplate", "blank");
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("fills a valid rectangular example and allows refilling after an edit", async () => {
    fixture.componentRef.setInput("selectedTemplate", "rectangular");
    await fixture.whenStable();
    const emitted = vi.fn();
    component.params.subscribe(emitted);
    const element = fixture.nativeElement as HTMLElement;
    const button = element.querySelector<HTMLButtonElement>("button");
    expect(button?.textContent).toContain("Rellenar ejemplo");
    button?.click();
    await fixture.whenStable();

    expect(emitted).toHaveBeenLastCalledWith(RECTANGULAR_MISSION_SEED);
    expect(
      element.querySelector<HTMLInputElement>("#mission-name")?.value,
    ).toBe(RECTANGULAR_MISSION_SEED.name);
    const width = element.querySelector<HTMLInputElement>("#survey-width");
    expect(width?.valueAsNumber).toBe(RECTANGULAR_MISSION_SEED.width);
    expect(
      element.querySelector<HTMLInputElement>("#survey-speed")?.valueAsNumber,
    ).toBe(RECTANGULAR_MISSION_SEED.speed);

    if (!width) throw new Error("Width input was not rendered.");
    width.value = "0";
    width.dispatchEvent(new Event("input"));
    await fixture.whenStable();
    expect(emitted).toHaveBeenLastCalledWith(undefined);

    button?.click();
    await fixture.whenStable();
    expect(width.valueAsNumber).toBe(RECTANGULAR_MISSION_SEED.width);
    expect(emitted).toHaveBeenLastCalledWith(RECTANGULAR_MISSION_SEED);

    const service = TestBed.inject(MissionService);
    expect(
      service.isValidMission(
        service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      ),
    ).toBe(true);
  });

  it("does not show the rectangular example button for a blank mission", () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector("button")).toBeNull();
  });
});
