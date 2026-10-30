import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionList } from "./mission-list";

describe("MissionList", () => {
  let component: MissionList;
  let fixture: ComponentFixture<MissionList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionList],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionList);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
