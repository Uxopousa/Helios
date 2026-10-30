import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionEditor } from "./mission-editor";
import { MissionEditorMap } from "./mission-editor-map/mission-editor-map";

@Component({ selector: "app-mission-editor-map", template: "" })
class MissionEditorMapStub {}

describe("MissionEditor", () => {
  let component: MissionEditor;
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
      providers: [provideRouter([])],
    })
      .overrideComponent(MissionEditor, {
        remove: { imports: [MissionEditorMap] },
        add: { imports: [MissionEditorMapStub] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(MissionEditor);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });
});
