import { Component } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { beforeEach, describe, expect, it } from "vitest";

import { MissionMap } from "../mission-map/mission-map";

import { MissionEditor } from "./mission-editor";

@Component({ selector: "app-mission-map", template: "" })
class MissionMapStub {}

describe("MissionEditor", () => {
  let component: MissionEditor;
  let fixture: ComponentFixture<MissionEditor>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MissionEditor],
      providers: [provideRouter([])],
    })
      .overrideComponent(MissionEditor, {
        remove: { imports: [MissionMap] },
        add: { imports: [MissionMapStub] },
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
