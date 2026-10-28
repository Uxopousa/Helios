import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionEditorMap } from "./mission-editor-map";

describe("MissionEditorMap", () => {
  let component: MissionEditorMap;
  let fixture: ComponentFixture<MissionEditorMap>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditorMap],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionEditorMap);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
