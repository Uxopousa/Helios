import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MissionCommandID } from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MissionEditorState } from "./mission-editor-state";

describe("MissionEditorState", () => {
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
