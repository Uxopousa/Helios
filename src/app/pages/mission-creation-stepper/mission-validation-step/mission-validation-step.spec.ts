import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionValidationStep } from "./mission-validation-step";

describe("MissionValidationStep", () => {
  let component: MissionValidationStep;
  let fixture: ComponentFixture<MissionValidationStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionValidationStep],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionValidationStep);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
