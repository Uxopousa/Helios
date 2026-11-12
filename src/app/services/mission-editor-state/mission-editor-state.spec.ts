import { TestBed } from "@angular/core/testing";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import {
  GimbalManagerFlags,
  Mission,
  MissionCommandID,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MissionEditorState } from "./mission-editor-state";

describe("MissionEditorState", () => {
  afterEach(() => vi.restoreAllMocks());

  it("groups consecutive values from a field while applying every change immediately", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "5": 1 });
    expect(state.mission()!.items[2].params["5"]).toBe(1);
    expect(state.canUndo()).toBe(true);
    clock.mockReturnValue(1200);
    state.updateItemParams(2, { "5": 15 });
    expect(state.mission()!.items[2].params["5"]).toBe(15);
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("starts a new group after a 500 ms pause without requiring a timer", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "1": 1 });
    clock.mockReturnValue(1499);
    state.updateItemParams(2, { "1": 15 });
    clock.mockReturnValue(1999);
    state.updateItemParams(2, { "1": 150 });
    state.undo();
    expect(state.mission()!.items[2].params["1"]).toBe(15);
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("separates fields and refocusing the same field even within the grouping delay", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "1": 15 });
    const first = state.mission();
    state.endFieldEdit();
    state.beginFieldEdit();
    state.updateItemParams(2, { "1": 16 });
    const second = state.mission();
    state.beginFieldEdit();
    state.updateItemParams(2, { "2": 3 });
    state.undo();
    expect(state.mission()).toBe(second);
    state.undo();
    expect(state.mission()).toBe(first);
    state.undo();
    expect(state.mission()).toBe(original);
  });

  it("keeps insertion and subsequent edits separate from the previous typing group", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "1": 15 });
    const edited = state.mission();
    state.addWaypoint({ latitude: 42, longitude: -1 });
    const inserted = state.mission();
    state.updateItemParams(2, { "1": 16 });
    state.undo();
    expect(state.mission()).toBe(inserted);
    state.undo();
    expect(state.mission()).toBe(edited);
    state.undo();
    expect(state.mission()).toBe(original);
  });

  it("starts fresh after undo even if typing continues in the same focused field", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "1": 1 });
    state.updateItemParams(2, { "1": 15 });
    state.undo();
    state.updateItemParams(2, { "1": 2 });
    state.updateItemParams(2, { "1": 25 });
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("does not add history or extend its delay for rejected and unchanged values", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission();
    const clock = vi.spyOn(Date, "now").mockReturnValue(1000);
    state.beginFieldEdit();
    state.updateItemParams(2, { "5": 1 });
    const first = state.mission();
    clock.mockReturnValue(1400);
    expect(state.updateItemParams(2, { "5": 91 })).toBe(false);
    expect(state.updateItemParams(2, { "5": 1 })).toBe(true);
    clock.mockReturnValue(1500);
    state.updateItemParams(2, { "5": 15 });
    state.undo();
    expect(state.mission()).toBe(first);
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("moves only takeoff when separating its position and restores the setting on undo", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission()!;
    const area = state.surveyArea();
    state.updateRectangularParams({
      ...RECTANGULAR_MISSION_SEED,
      takeoffPosition: { latitude: 38, longitude: -2 },
    });
    expect(state.mission()!.items[0].params).toMatchObject({
      "5": 38,
      "6": -2,
    });
    expect(state.mission()!.items.slice(1)).toEqual(original.items.slice(1));
    expect(state.surveyArea()).toBe(area);
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.params()).not.toHaveProperty("takeoffPosition");
  });

  it("keeps custom takeoff fixed when moving the center and relinks it when requested", () => {
    const state = TestBed.inject(MissionEditorState);
    const params = {
      ...RECTANGULAR_MISSION_SEED,
      takeoffPosition: { latitude: 38, longitude: -2 },
    };
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(params),
      params,
    );
    const moved = { ...params, latitude: 39 };
    state.updateRectangularParams(moved);
    expect(state.mission()!.items[0].params).toMatchObject({
      "5": 38,
      "6": -2,
    });
    const before = state.mission();
    const beforeParams = state.params();
    state.updateRectangularParams({ ...moved, takeoffPosition: undefined });
    expect(state.mission()!.items[0].params).toMatchObject({
      "5": 39,
      "6": moved.longitude,
    });
    state.undo();
    expect(state.mission()).toBe(before);
    expect(state.params()).toBe(beforeParams);
  });

  it("does not add history for equivalent takeoff coordinates or invalid ones", () => {
    const state = TestBed.inject(MissionEditorState);
    const params = {
      ...RECTANGULAR_MISSION_SEED,
      takeoffPosition: { latitude: 38, longitude: -2 },
    };
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(params),
      params,
    );
    const original = state.mission();
    expect(
      state.updateRectangularParams({
        ...params,
        takeoffPosition: { ...params.takeoffPosition },
      }),
    ).toBe(true);
    expect(
      state.updateRectangularParams({
        ...params,
        takeoffPosition: { latitude: 91, longitude: -2 },
      }),
    ).toBe(false);
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("synchronizes takeoff item edits with the rectangular settings and preserves them on regeneration", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    state.updateItemParams(0, { "5": 38, "6": -2 });
    expect(state.params()).toMatchObject({
      takeoffPosition: { latitude: 38, longitude: -2 },
    });
    const current = state.params()!;
    if (current.type !== "rectangular")
      throw new Error("Expected rectangular params");
    state.updateRectangularParams({ ...current, width: current.width + 10 });
    expect(state.mission()!.items[0].params).toMatchObject({
      "5": 38,
      "6": -2,
    });
    state.undo();
    state.undo();
    expect(state.params()).not.toHaveProperty("takeoffPosition");
  });

  it("checks the current mission without resetting the session, selection or undo history", () => {
    const state = TestBed.inject(MissionEditorState);
    expect(state.isCurrentMissionValid()).toBe(false);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    state.selectItem(2);
    state.renameMission("Misión editada");
    const mission = state.mission();
    const selected = state.selectedItem();
    expect(state.isCurrentMissionValid()).toBe(true);
    expect(state.mission()).toBe(mission);
    expect(state.selectedItem()).toBe(selected);
    expect(state.loadError()).toBeUndefined();
    state.undo();
    expect(state.mission()!.name).toBe(RECTANGULAR_MISSION_SEED.name);
    expect(state.canUndo()).toBe(false);
  });

  it.each<{
    description: string;
    invalidate: (mission: Mission) => void;
  }>([
    {
      description: "empty items",
      invalidate: (mission) => {
        mission.items = [];
      },
    },
    {
      description: "empty name",
      invalidate: (mission) => {
        mission.name = " ";
      },
    },
    {
      description: "missing takeoff",
      invalidate: (mission) => {
        mission.items[0].commandID = MissionCommandID.WAYPOINT;
      },
    },
    {
      description: "missing RTL",
      invalidate: (mission) => {
        mission.items.at(-1)!.commandID = MissionCommandID.WAYPOINT;
      },
    },
    {
      description: "intermediate takeoff",
      invalidate: (mission) => {
        mission.items[2] = { ...mission.items[0], seq: 2 };
      },
    },
    {
      description: "invalid sequence",
      invalidate: (mission) => {
        mission.items[2].seq = 99;
      },
    },
    {
      description: "invalid coordinates",
      invalidate: (mission) => {
        mission.items[2].params["5"] = 91;
      },
    },
  ])(
    "rejects $description while preserving the current session and undo history",
    ({ invalidate }) => {
      const state = TestBed.inject(MissionEditorState);
      const service = TestBed.inject(MissionService);
      const original = service.createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      );
      state.startEditing(original, RECTANGULAR_MISSION_SEED);
      state.selectItem(2);
      state.renameMission("Misión actual");
      const current = state.mission();
      const currentParams = state.params();
      const selection = state.selectedItem();
      const area = state.surveyArea();
      const invalid = structuredClone(original);
      invalidate(invalid);
      const inputSnapshot = structuredClone(invalid);
      expect(state.startEditing(invalid, RECTANGULAR_MISSION_SEED)).toBe(false);
      expect(state.loadError()).toContain("debe contener items válidos");
      expect(state.mission()).toBe(current);
      expect(state.params()).toBe(currentParams);
      expect(state.selectedItem()).toBe(selection);
      expect(state.surveyArea()).toBe(area);
      expect(invalid).toEqual(inputSnapshot);
      state.undo();
      expect(state.mission()).toEqual(original);
      expect(state.canUndo()).toBe(false);
      expect(state.startEditing(original, RECTANGULAR_MISSION_SEED)).toBe(true);
      expect(state.loadError()).toBeUndefined();
    },
  );

  it("rejects an invalid first mission without opening a session", () => {
    const state = TestBed.inject(MissionEditorState);
    expect(
      state.startEditing(
        { name: "Vacía", items: [] },
        RECTANGULAR_MISSION_SEED,
      ),
    ).toBe(false);
    expect(state.mission()).toBeUndefined();
    expect(state.params()).toBeUndefined();
    expect(state.canUndo()).toBe(false);
    expect(state.loadError()).toContain("debe contener items válidos");
  });

  it("rejects conflicting gimbal reference edits without changing the mission or undo history", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    const original = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    state.startEditing(original, RECTANGULAR_MISSION_SEED);
    state.addItem(MissionCommandID.GIMBAL_PITCHYAW);
    const item = state.selectedItem()!;
    const before = state.mission();
    expect(
      state.updateItemParams(item.seq, {
        "5":
          GimbalManagerFlags.YAW_IN_VEHICLE_FRAME |
          GimbalManagerFlags.YAW_IN_EARTH_FRAME,
      }),
    ).toBe(false);
    expect(state.mission()).toBe(before);
    expect(state.selectedItem()).toBe(item);
    state.undo();
    expect(state.mission()).toEqual(original);
    expect(state.canUndo()).toBe(false);
  });

  it.each([0, 2, 3])(
    "rejects loaded speed type %s with an error without replacing the current mission",
    (speedType) => {
      const state = TestBed.inject(MissionEditorState);
      const mission = TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      );
      expect(state.startEditing(mission, RECTANGULAR_MISSION_SEED)).toBe(true);
      state.renameMission("Misión actual");
      const current = state.mission();
      const invalid = structuredClone(mission);
      invalid.items[1].params["1"] = speedType;
      expect(state.startEditing(invalid, RECTANGULAR_MISSION_SEED)).toBe(false);
      expect(state.loadError()).toContain(
        "solo se admite velocidad respecto al suelo",
      );
      expect(state.mission()).toBe(current);
      expect(state.canUndo()).toBe(true);
      expect(state.updateItemParams(1, { "1": speedType })).toBe(false);
      expect(state.mission()).toBe(current);
      expect(state.startEditing(mission, RECTANGULAR_MISSION_SEED)).toBe(true);
      expect(state.loadError()).toBeUndefined();
      expect(state.canUndo()).toBe(false);
    },
  );

  it("keeps action groups after the nearest regenerated waypoint and restores the original order on undo", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    const changes = {
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    };
    const generated = service.createRectangularMission(changes);
    const target = generated.items[6];
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    mission.items[2].params["5"] = target.params["5"] + 0.000001;
    mission.items[2].params["6"] = target.params["6"];
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    state.selectItem(2);
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    state.addItem(MissionCommandID.GIMBAL_PITCHYAW);
    const previous = state.mission();
    state.updateRectangularParams(changes);
    const items = state.mission()!.items;
    const cameraIndex = items.findIndex(
      (item) => item.commandID === MissionCommandID.IMAGE_START_CAPTURE,
    );
    expect(cameraIndex).toBe(7);
    expect(items[cameraIndex - 1].params).toEqual(target.params);
    expect(items[cameraIndex + 1].commandID).toBe(
      MissionCommandID.GIMBAL_PITCHYAW,
    );
    expect(state.selectedItem()?.seq).toBe(cameraIndex + 1);
    expect(service.isValidMission(state.mission()!)).toBe(true);
    state.updateRectangularParams({ ...changes, width: changes.width + 1 });
    const next = state.mission()!.items;
    const nextCamera = next.findIndex(
      (item) => item.commandID === MissionCommandID.IMAGE_START_CAPTURE,
    );
    expect(next[nextCamera - 1].commandID).toBe(MissionCommandID.WAYPOINT);
    expect(next[nextCamera + 1].commandID).toBe(
      MissionCommandID.GIMBAL_PITCHYAW,
    );
    state.undo();
    state.undo();
    expect(state.mission()).toBe(previous);
  });

  it("keeps actions with manual positions and with the fixed takeoff anchor", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    state.selectItem(0);
    state.addItem(MissionCommandID.VIDEO_START_CAPTURE);
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    state.updateRectangularParams({
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    });
    const items = state.mission()!.items;
    expect(items[0].commandID).toBe(MissionCommandID.TAKEOFF);
    expect(items[1].commandID).toBe(MissionCommandID.VIDEO_START_CAPTURE);
    const cameraIndex = items.findIndex(
      (item) => item.commandID === MissionCommandID.IMAGE_START_CAPTURE,
    );
    expect(items[cameraIndex - 1].params).toMatchObject({
      "5": 42.5,
      "6": -1.5,
    });
    expect(state.selectedItem()?.seq).toBe(cameraIndex);
  });

  it.each([MissionCommandID.WAYPOINT, MissionCommandID.LOITER_TIME])(
    "places command %s at map coordinates before RTL",
    (commandID) => {
      const state = TestBed.inject(MissionEditorState);
      const service = TestBed.inject(MissionService);
      state.startEditing(
        service.createRectangularMission(RECTANGULAR_MISSION_SEED),
        RECTANGULAR_MISSION_SEED,
      );
      const original = state.mission()!;
      const area = state.surveyArea();
      state.selectItem(2);
      state.addItem(commandID, { latitude: 42.5, longitude: -1.5 });
      const item = state.selectedItem()!;
      expect(item.commandID).toBe(commandID);
      expect(item.seq).toBe(original.items.length - 1);
      expect(item.params).toMatchObject({
        "5": 42.5,
        "6": -1.5,
        "7": RECTANGULAR_MISSION_SEED.altitude,
      });
      expect(service.isValidMission(state.mission()!)).toBe(true);
      expect(state.surveyArea()).toBe(area);
      expect(state.mission()!.items.at(-1)!.commandID).toBe(
        MissionCommandID.RTL,
      );
      state.undo();
      expect(state.mission()).toBe(original);
    },
  );

  it.each([
    MissionCommandID.CHANGE_SPEED,
    MissionCommandID.GIMBAL_PITCHYAW,
    MissionCommandID.IMAGE_START_CAPTURE,
    MissionCommandID.IMAGE_STOP_CAPTURE,
    MissionCommandID.VIDEO_START_CAPTURE,
    MissionCommandID.VIDEO_STOP_CAPTURE,
  ])("inserts action %s after the selected item", (commandID) => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    state.selectItem(2);
    state.addItem(commandID);
    expect(state.selectedItem()).toMatchObject({ seq: 3, commandID });
    expect(service.isValidMission(state.mission()!)).toBe(true);
    expect(state.mission()!.items[0].commandID).toBe(MissionCommandID.TAKEOFF);
    expect(state.mission()!.items.at(-1)!.commandID).toBe(MissionCommandID.RTL);
  });

  it("rejects landing insertion without changing the session or undo history", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    state.selectItem(2);
    const original = state.mission();
    const selected = state.selectedItem();
    const params = state.params();
    const area = state.surveyArea();
    state.addItem(MissionCommandID.LAND, { latitude: 42.5, longitude: -1.5 });
    state.addItem(MissionCommandID.LAND);
    expect(state.mission()).toBe(original);
    expect(state.selectedItem()).toBe(selected);
    expect(state.params()).toBe(params);
    expect(state.surveyArea()).toBe(area);
    expect(state.canUndo()).toBe(false);
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    const edited = state.mission();
    const waypoint = state.selectedItem();
    state.addItem(MissionCommandID.LAND, { latitude: 42.6, longitude: -1.6 });
    expect(state.mission()).toBe(edited);
    expect(state.selectedItem()).toBe(waypoint);
    state.undo();
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
  });

  it("keeps the model and form of an existing landing available for editing", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    const landing = service.buildMissionCommandFromParams(
      MissionCommandID.LAND,
    )!;
    mission.items[2] = {
      ...mission.items[2],
      commandID: landing.commandID,
      params: landing.params,
    };
    expect(state.startEditing(mission, RECTANGULAR_MISSION_SEED)).toBe(true);
    expect(state.updateItemParams(2, { "7": 1 })).toBe(true);
    expect(
      service.buildMissionItem(state.mission()!.items[2])!.getFormValues()
        .fields.length,
    ).toBeGreaterThan(0);
    expect(state.mission()!.items[2].params["7"]).toBe(1);
  });

  it("appends unanchored actions, assigns unique capture sequences and protects the fixed commands", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.mission()!;
    state.addItem(MissionCommandID.TAKEOFF);
    state.addItem(MissionCommandID.RTL);
    state.addItem(MissionCommandID.LOITER_TIME);
    state.addItem(MissionCommandID.LAND, { latitude: NaN, longitude: 0 });
    expect(state.mission()).toBe(original);
    expect(state.canUndo()).toBe(false);
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    expect(state.selectedItem()).toMatchObject({
      seq: original.items.length - 1,
      params: { "3": 1, "4": 1 },
    });
    state.selectItem(state.mission()!.items.at(-1)!.seq);
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    expect(state.selectedItem()).toMatchObject({
      seq: state.mission()!.items.length - 2,
      params: { "4": 2 },
    });
    expect(state.mission()!.items.at(-1)!.commandID).toBe(MissionCommandID.RTL);
  });

  it("manages photo sequences across modes while preserving loaded identifiers and undo", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    const firstSeq = state.selectedItem()!.seq;
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    const secondSeq = state.selectedItem()!.seq;
    expect(state.selectedItem()!.params["4"]).toBe(2);
    const original = state.mission();
    expect(state.updateItemParams(firstSeq, { "3": 0 })).toBe(true);
    expect(state.mission()!.items[firstSeq].params).toMatchObject({
      "3": 0,
      "4": 0,
    });
    expect(state.updateItemParams(firstSeq, { "3": 5 })).toBe(true);
    expect(state.mission()!.items[firstSeq].params).toMatchObject({
      "3": 5,
      "4": 0,
    });
    expect(state.updateItemParams(firstSeq, { "3": 1 })).toBe(true);
    expect(state.mission()!.items[firstSeq].params).toMatchObject({
      "3": 1,
      "4": 3,
    });
    expect(state.mission()!.items[secondSeq].params["4"]).toBe(2);
    expect(state.updateItemParams(firstSeq, { "2": 2 })).toBe(true);
    expect(state.mission()!.items[firstSeq].params["4"]).toBe(3);
    state.undo();
    state.undo();
    state.undo();
    state.undo();
    expect(state.mission()).toBe(original);
    const loaded = structuredClone(state.mission()!);
    loaded.items[firstSeq].params["4"] = 20;
    state.startEditing(loaded, RECTANGULAR_MISSION_SEED);
    const unchanged = state.mission();
    expect(state.updateItemParams(firstSeq, { "3": 1 })).toBe(true);
    expect(state.mission()).toBe(unchanged);
    expect(state.canUndo()).toBe(false);
    expect(state.updateItemParams(firstSeq, { "2": 3 })).toBe(true);
    expect(state.mission()!.items[firstSeq].params["4"]).toBe(20);
    state.addItem(MissionCommandID.IMAGE_START_CAPTURE);
    expect(state.selectedItem()!.params["4"]).toBe(21);
    expect(service.isValidMission(state.mission()!)).toBe(true);
  });

  it("preserves all manually added types when regenerating the rectangle", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    state.addItem(MissionCommandID.WAYPOINT, {
      latitude: 42.5,
      longitude: -1.5,
    });
    state.addItem(MissionCommandID.LOITER_TIME, {
      latitude: 42.6,
      longitude: -1.6,
    });
    state.selectItem(2);
    state.addItem(MissionCommandID.VIDEO_START_CAPTURE);
    state.updateRectangularParams({
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    });
    expect(
      state
        .mission()!
        .items.slice(-3)
        .map((item) => item.commandID),
    ).toEqual([
      MissionCommandID.WAYPOINT,
      MissionCommandID.LOITER_TIME,
      MissionCommandID.RTL,
    ]);
    const actions = state.mission()!.items;
    const videoIndex = actions.findIndex(
      (item) => item.commandID === MissionCommandID.VIDEO_START_CAPTURE,
    );
    expect(actions[videoIndex - 1].commandID).toBe(MissionCommandID.WAYPOINT);
    expect(videoIndex).toBeLessThan(actions.length - 4);
  });

  it.each([0, 1, 2, 3])(
    "moves survey corner %s with its waypoint and restores it on undo",
    (cornerIndex) => {
      const state = TestBed.inject(MissionEditorState);
      state.startEditing(
        TestBed.inject(MissionService).createRectangularMission(
          RECTANGULAR_MISSION_SEED,
        ),
        RECTANGULAR_MISSION_SEED,
      );
      const original = state.surveyArea()!;
      const corner = original[cornerIndex];
      const waypoint = state
        .mission()!
        .items.find(
          (item) =>
            item.commandID === MissionCommandID.WAYPOINT &&
            Math.abs(item.params["5"] - corner.latitude) < 1e-9 &&
            Math.abs(item.params["6"] - corner.longitude) < 1e-9,
        )!;
      state.reorderItems(waypoint.seq, 2);
      state.updateItemParams(2, {
        "5": corner.latitude + 0.0001,
        "6": corner.longitude + 0.0001,
      });
      const updated = state.surveyArea()!;
      expect(updated[cornerIndex]).toMatchObject({
        latitude: corner.latitude + 0.0001,
        longitude: corner.longitude + 0.0001,
      });
      expect(updated.at(-1)).toEqual(updated[0]);
      expect(
        updated.slice(0, 4).filter((_, index) => index !== cornerIndex),
      ).toEqual(
        original.slice(0, 4).filter((_, index) => index !== cornerIndex),
      );
      state.undo();
      expect(state.surveyArea()).toEqual(original);
    },
  );

  it("keeps the edited boundary on rename and ignores manual waypoints at its corners", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    const original = state.surveyArea()!;
    state.addWaypoint(original[0]);
    state.updateItemParams(state.selectedItem()!.seq, { "5": 42 });
    expect(state.surveyArea()).toBe(original);
    const corner = original[3];
    const waypoint = state
      .mission()!
      .items.find(
        (item) =>
          item.commandID === MissionCommandID.WAYPOINT &&
          Math.abs(item.params["5"] - corner.latitude) < 1e-9 &&
          Math.abs(item.params["6"] - corner.longitude) < 1e-9,
      )!;
    state.updateItemParams(waypoint.seq, { "5": corner.latitude + 0.0001 });
    const edited = state.surveyArea();
    state.renameMission("Misión ajustada");
    expect(state.surveyArea()).toBe(edited);
  });

  it("undoes data changes in order and resets history for a new mission", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    const mission = service.createRectangularMission(RECTANGULAR_MISSION_SEED);
    state.undo();
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    expect(state.canUndo()).toBe(false);
    state.selectItem(2);
    state.updateItemParams(2, { "5": 91 });
    state.updateItemParams(2, { "7": mission.items[2].params["7"] });
    state.reorderItems(0, 2);
    state.renameMission(mission.name);
    expect(state.canUndo()).toBe(false);
    const snapshot = () => ({
      mission: state.mission(),
      params: state.params(),
      selected: state.selectedItem()?.seq,
    });
    const snapshots = [snapshot()];
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    snapshots.push(snapshot());
    const seq = state.selectedItem()!.seq;
    state.updateItemParams(seq, { "7": 75 });
    snapshots.push(snapshot());
    state.reorderItems(seq, 2);
    snapshots.push(snapshot());
    state.deleteItem(2);
    snapshots.push(snapshot());
    state.renameMission("Nuevo nombre");
    snapshots.push(snapshot());
    state.updateRectangularParams({
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    });
    for (const previous of snapshots.reverse()) {
      expect(state.canUndo()).toBe(true);
      state.undo();
      expect(snapshot()).toEqual(previous);
      expect(state.mission()).toBe(previous.mission);
    }
    expect(state.canUndo()).toBe(false);
    state.undo();
    expect(state.mission()).toBe(snapshots.at(-1)!.mission);
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    expect(state.canUndo()).toBe(true);
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    expect(state.canUndo()).toBe(false);
  });

  it("restores manual waypoint provenance when undoing a deletion", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    state.deleteItem(state.selectedItem()!.seq);
    state.undo();
    state.updateRectangularParams({
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    });
    expect(state.mission()!.items.at(-2)).toMatchObject({
      params: { "5": 42.5, "6": -1.5 },
    });
  });

  it("regenerates the rectangle while retaining manual waypoints after reordering and deletion", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    state.addWaypoint({ latitude: 42.5, longitude: -1.5 });
    const manualSeq = state.selectedItem()!.seq;
    state.reorderItems(manualSeq, 2);
    state.updateItemParams(2, { "5": 42.6 });
    state.deleteItem(1);
    const changes = {
      ...RECTANGULAR_MISSION_SEED,
      width: RECTANGULAR_MISSION_SEED.width + 20,
    };
    expect(state.updateRectangularParams(changes)).toBe(true);
    const generated = service.createRectangularMission(changes);
    const items = state.mission()!.items;
    expect(items).toHaveLength(generated.items.length + 1);
    expect(items.slice(0, -2)).toEqual(generated.items.slice(0, -1));
    expect(items.at(-2)).toMatchObject({
      commandID: MissionCommandID.WAYPOINT,
      params: { "5": 42.6, "6": -1.5 },
    });
    expect(state.selectedItem()).toBe(items.at(-2));
    expect(items.at(-1)!.commandID).toBe(MissionCommandID.RTL);
    expect(items.map((item) => item.seq)).toEqual(
      items.map((_, index) => index),
    );
    state.updateRectangularParams({ ...changes, altitude: 75, speed: 8 });
    expect(state.mission()!.items.at(-2)!.params["7"]).toBe(75);
    expect(state.mission()!.items.at(-2)!.params["5"]).toBe(42.6);
    expect(
      state
        .mission()!
        .items.find((item) => item.commandID === MissionCommandID.CHANGE_SPEED)!
        .params["2"],
    ).toBe(8);
    const valid = state.mission();
    expect(state.updateRectangularParams({ ...changes, width: NaN })).toBe(
      false,
    );
    expect(state.mission()).toBe(valid);
  });

  it("renames the mission and its parameters while rejecting an empty name", () => {
    const state = TestBed.inject(MissionEditorState);
    state.startEditing(
      TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      ),
      RECTANGULAR_MISSION_SEED,
    );
    state.renameMission("Misión ajustada");
    expect(state.mission()!.name).toBe("Misión ajustada");
    expect(state.params()!.name).toBe("Misión ajustada");
    const previous = state.mission();
    state.renameMission("  ");
    expect(state.mission()).toBe(previous);
  });

  it("deletes interior items, renumbers and preserves the selected item", () => {
    const state = TestBed.inject(MissionEditorState);
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    state.selectItem(3);
    const previous = state.mission()!;
    state.deleteItem(0);
    state.deleteItem(previous.items.length - 1);
    state.deleteItem(-1);
    expect(state.mission()).toBe(previous);
    expect(state.canDeleteItem(0)).toBe(false);
    expect(state.canDeleteItem(previous.items.length - 1)).toBe(false);
    state.deleteItem(2);
    const items = state.mission()!.items;
    expect(items).toHaveLength(previous.items.length - 1);
    expect(items.map((item) => item.seq)).toEqual(
      items.map((_, index) => index),
    );
    expect(state.selectedItem()).toEqual({ ...previous.items[3], seq: 2 });
    expect(previous).toEqual(mission);
    state.deleteItem(2);
    expect(state.selectedItem()).toBeUndefined();
    expect(state.mission()!.items[0].commandID).toBe(MissionCommandID.TAKEOFF);
    expect(state.mission()!.items.at(-1)!.commandID).toBe(MissionCommandID.RTL);
  });

  it("validates parameter updates and preserves item identity, selection and the previous mission", () => {
    const state = TestBed.inject(MissionEditorState);
    state.updateItemParams(2, { "7": 75 });
    expect(state.mission()).toBeUndefined();
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    state.selectItem(2);
    const previous = state.mission()!;
    const params = state.params();
    state.updateItemParams(2, { "5": 42.5, "7": 75, "4": NaN });
    const updated = state.mission()!;
    expect(updated.items[2]).toEqual({
      ...previous.items[2],
      params: { ...previous.items[2].params, "5": 42.5, "7": 75, "4": NaN },
    });
    expect(updated.items[0]).toBe(previous.items[0]);
    expect(updated.items.at(-1)).toBe(previous.items.at(-1));
    expect(previous).toEqual(mission);
    expect(state.params()).toBe(params);
    expect(state.selectedItem()).toBe(updated.items[2]);
    state.updateItemParams(2, { "4": NaN });
    state.updateItemParams(2, { "5": 91 });
    state.updateItemParams(2, { "7": Infinity });
    state.updateItemParams(2, { "2": -1 });
    state.updateItemParams(-1, { "7": 20 });
    expect(state.mission()).toBe(updated);
  });

  it("inserts validated waypoints before RTL without changing the previous mission", () => {
    const state = TestBed.inject(MissionEditorState);
    const position = { latitude: 42.5, longitude: -1.5 };
    state.addWaypoint(position);
    expect(state.mission()).toBeUndefined();
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    const previous = state.mission()!;
    state.addWaypoint(position);
    state.addWaypoint({ latitude: 42.6, longitude: -1.6 });
    const items = state.mission()!.items;
    expect(previous).toEqual(mission);
    expect(items).toHaveLength(previous.items.length + 2);
    expect(items[0]).toEqual(previous.items[0]);
    expect(items.at(-1)!.commandID).toBe(MissionCommandID.RTL);
    expect(items.at(-3)).toMatchObject({
      commandID: MissionCommandID.WAYPOINT,
      systemID: previous.items[0].systemID,
      componentID: previous.items[0].componentID,
      params: { "5": 42.5, "6": -1.5, "7": RECTANGULAR_MISSION_SEED.altitude },
    });
    expect(items.map((item) => item.seq)).toEqual(items.map((_, seq) => seq));
    expect(state.selectedItem()).toBe(items.at(-2));
    const valid = state.mission();
    state.addWaypoint({ latitude: NaN, longitude: 0 });
    state.addWaypoint({ latitude: 91, longitude: 0 });
    expect(state.mission()).toBe(valid);
  });

  it("starts empty and shares the editing session across consumers", () => {
    const state = TestBed.inject(MissionEditorState);
    expect(state.mission()).toBeUndefined();
    expect(state.params()).toBeUndefined();
    expect(state.selectedItem()).toBeUndefined();

    const params = { ...RECTANGULAR_MISSION_SEED };
    const mission =
      TestBed.inject(MissionService).createRectangularMission(params);
    state.startEditing(mission, params);
    const otherConsumer = TestBed.inject(MissionEditorState);
    expect(otherConsumer.mission()).toEqual(mission);
    expect(otherConsumer.params()).toEqual(params);

    mission.items[0].params["7"] = 999;
    params.altitude = 999;
    expect(state.mission()?.items[0].params["7"]).toBe(
      RECTANGULAR_MISSION_SEED.altitude,
    );
    expect(state.params()).toEqual(RECTANGULAR_MISSION_SEED);
  });

  it("selects mission items and resets selection for a new editing session", () => {
    const state = TestBed.inject(MissionEditorState);
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    state.selectItem(2);
    expect(state.selectedItem()).toEqual(mission.items[2]);
    state.selectItem(-1);
    expect(state.selectedItem()).toBeUndefined();
    state.selectItem(2);
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    expect(state.selectedItem()).toBeUndefined();
  });

  it.each([
    { from: 2, to: 4, order: [0, 1, 3, 4, 2] },
    { from: 4, to: 2, order: [0, 1, 4, 2, 3] },
  ])(
    "reorders items from $from to $to without mutating the previous mission",
    ({ from, to, order }) => {
      const state = TestBed.inject(MissionEditorState);
      const mission = TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      );
      state.startEditing(mission, RECTANGULAR_MISSION_SEED);
      const previous = state.mission()!;
      const params = state.params();
      state.reorderItems(from, to);
      const reordered = state.mission()!.items;
      expect(reordered.slice(0, 5).map((item) => item.params)).toEqual(
        order.map((index) => previous.items[index].params),
      );
      expect(reordered.map((item) => item.seq)).toEqual(
        reordered.map((_, index) => index),
      );
      expect(previous).toEqual(mission);
      expect(state.params()).toBe(params);
      expect(state.selectedItem()).toBeUndefined();
    },
  );

  it.each([
    { selected: 2, expected: 4 },
    { selected: 3, expected: 2 },
    { selected: 4, expected: 3 },
    { selected: 5, expected: 5 },
  ])(
    "keeps item $selected selected at sequence $expected after reordering",
    ({ selected, expected }) => {
      const state = TestBed.inject(MissionEditorState);
      const mission = TestBed.inject(MissionService).createRectangularMission(
        RECTANGULAR_MISSION_SEED,
      );
      state.startEditing(mission, RECTANGULAR_MISSION_SEED);
      state.selectItem(selected);
      const original = state.selectedItem()!;
      state.reorderItems(2, 4);
      expect(state.selectedItem()).toEqual({ ...original, seq: expected });
    },
  );

  it("ignores invalid indices and drops in the same position", () => {
    const state = TestBed.inject(MissionEditorState);
    state.reorderItems(0, 1);
    expect(state.mission()).toBeUndefined();
    const mission = TestBed.inject(MissionService).createRectangularMission(
      RECTANGULAR_MISSION_SEED,
    );
    state.startEditing(mission, RECTANGULAR_MISSION_SEED);
    const previous = state.mission();
    for (const [from, to] of [
      [2, 2],
      [-1, 2],
      [2, 999],
      [0.5, 2],
      [2, NaN],
    ]) {
      state.reorderItems(from, to);
      expect(state.mission()).toBe(previous);
    }
  });

  it("pins takeoff and RTL and prevents other items from crossing the endpoints", () => {
    const state = TestBed.inject(MissionEditorState);
    const service = TestBed.inject(MissionService);
    state.startEditing(
      service.createRectangularMission(RECTANGULAR_MISSION_SEED),
      RECTANGULAR_MISSION_SEED,
    );
    const previous = state.mission()!;
    const last = previous.items.length - 1;
    expect(state.canReorderItem(0)).toBe(false);
    expect(state.canReorderItem(last)).toBe(false);
    expect(state.canReorderItem(2)).toBe(true);
    for (const [from, to] of [
      [0, 2],
      [last, 2],
      [2, 0],
      [2, last],
    ]) {
      state.reorderItems(from, to);
      expect(state.mission()).toBe(previous);
    }
    state.reorderItems(2, last - 1);
    expect(state.mission()!.items[0]).toEqual(previous.items[0]);
    expect(state.mission()!.items[last]).toEqual(previous.items[last]);
    expect(service.isValidMission(state.mission()!)).toBe(true);
  });
});
