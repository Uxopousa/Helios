import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionTypeStep } from "./mission-type-step";

describe("MissionTypeStep", () => {
  let component: MissionTypeStep;
  let fixture: ComponentFixture<MissionTypeStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionTypeStep],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionTypeStep);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
