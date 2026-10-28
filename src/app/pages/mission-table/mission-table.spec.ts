import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionTable } from "./mission-table";

describe("MissionTable", () => {
  let component: MissionTable;
  let fixture: ComponentFixture<MissionTable>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionTable],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionTable);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
