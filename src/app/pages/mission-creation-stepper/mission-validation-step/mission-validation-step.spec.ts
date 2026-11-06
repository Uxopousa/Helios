import { Component, input, output } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MapMissionItem } from "../../../services/map-service/map-models";
import { MapService } from "../../../services/map-service/map-service";
import { MissionMap } from "../../mission-map/mission-map";
import { Coordinate } from "../../mission-map/mission-map.models";

import { MissionValidationStep } from "./mission-validation-step";

@Component({ selector: "app-mission-map", template: "" })
class MissionMapStub {
  readonly items = input<readonly MapMissionItem[]>([]);
  readonly selectedItemSeq = input<number>();
  readonly isEditable = input(false);
  readonly itemSelected = output<number>();
  readonly path = input<readonly Coordinate[]>([]);
  readonly area = input<readonly Coordinate[]>([]);
}

describe("MissionValidationStep", () => {
  let component: MissionValidationStep;
  let fixture: ComponentFixture<MissionValidationStep>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionValidationStep],
      providers: [MapService],
    })
      .overrideComponent(MissionValidationStep, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
      })
      .compileComponents();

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
