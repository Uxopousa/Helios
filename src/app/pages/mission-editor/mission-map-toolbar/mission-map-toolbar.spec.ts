import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionMapToolbar } from "./mission-map-toolbar";

describe("MissionMapToolbar", () => {
  let component: MissionMapToolbar;
  let fixture: ComponentFixture<MissionMapToolbar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionMapToolbar],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionMapToolbar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
