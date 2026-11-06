import { TestBed } from "@angular/core/testing";
import { describe, expect, it } from "vitest";

import { RECTANGULAR_MISSION_SEED } from "../../../seed/mission-params.seed";
import { MissionService } from "../mission-service/mission-service";

import { MissionEditorState } from "./mission-editor-state";

describe("MissionEditorState", () => {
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

    // Later changes in the creation flow must not mutate the editing session.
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
});
