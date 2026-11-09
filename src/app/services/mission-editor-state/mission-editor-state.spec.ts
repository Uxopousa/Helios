import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MissionCommandID } from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MissionEditorState } from "./mission-editor-state";

describe("MissionEditorState", () => {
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
