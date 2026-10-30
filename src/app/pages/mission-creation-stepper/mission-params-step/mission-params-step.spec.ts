import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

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
});
