import { ComponentFixture, TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionEditor } from "./mission-editor";

describe("MissionEditor", () => {
  let component: MissionEditor;
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
    }).compileComponents();

    fixture = TestBed.createComponent(MissionEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
