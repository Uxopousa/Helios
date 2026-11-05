import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MapService } from "../../../services/map-service/map-service";

import { MissionValidationStep } from "./mission-validation-step";

describe("MissionValidationStep", () => {
  let component: MissionValidationStep;
  let fixture: ComponentFixture<MissionValidationStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionValidationStep],
      providers: [MapService],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionValidationStep);
    fixture.componentRef.setInput("params", {
      type: "blank",
      name: "Misión de prueba",
    });
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
