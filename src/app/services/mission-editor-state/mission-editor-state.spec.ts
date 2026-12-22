import { TestBed } from "@angular/core/testing";
import { beforeEach, describe, expect, it } from "vitest";

import {
  MissionCommandID,
  SpeedType,
  ChangeSpeedCommandParam,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MissionEditorState } from "./mission-editor-state";

describe("mission editor state", () => {
  let editor: MissionEditorState;
  let missionService: MissionService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    editor = TestBed.inject(MissionEditorState);
    missionService = TestBed.inject(MissionService);
  });

  it("keeps a rejected mission out of the active session", () => {
    const valid = missionService.createBlankMission(
      "Current",
      { latitude: 42, longitude: -1 },
      50,
    )!;
    expect(
      editor.startEditing(valid, { type: "blank", name: valid.name }),
    ).toBe(true);

    const foreignSpeed = missionService.createMissionItem({
      seq: 1,
      systemID: 1,
      componentID: 1,
      commandID: MissionCommandID.CHANGE_SPEED,
      params: { [ChangeSpeedCommandParam.TYPE]: SpeedType.AIRSPEED },
    })!;
    const unsupported = {
      name: "Unsupported",
      items: [valid.items[0], foreignSpeed, { ...valid.items[1], seq: 2 }],
    };

    expect(
      editor.startEditing(unsupported, {
        type: "blank",
        name: unsupported.name,
      }),
    ).toBe(false);
    expect(editor.mission()).toEqual(valid);
    expect(editor.loadError()).toContain("velocidad respecto al suelo");
  });

  it("does not add undo history for a rejected waypoint or a no-op edit", () => {
    expect(
      editor.startBlankMission("Current", { latitude: 42, longitude: -1 }, 50),
    ).toBe(true);
    editor.addWaypoint({ latitude: 42.001, longitude: -1.001 });
    const mission = editor.mission();
    expect(mission?.items).toHaveLength(3);

    editor.updateItemParams(1, {});
    editor.addWaypoint({ latitude: 100, longitude: -1 });
    expect(editor.mission()).toEqual(mission);

    editor.undo();
    expect(editor.mission()?.items).toHaveLength(2);
    expect(editor.canUndo()).toBe(false);
  });
});
