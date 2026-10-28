import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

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
});
