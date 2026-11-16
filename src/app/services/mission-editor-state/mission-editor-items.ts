import { Coordinate, Coordinates, GeoCoordinate } from "../coordinates";
import {
  ChangeSpeedCommandParam,
  MissionCommandID,
  MissionCommandParams,
  MissionItem,
  MissionParams,
  PositionCommandParam,
  SpeedType,
} from "../mission-service/mission-models";

import { MISSION_COMMAND_PLACEMENT } from "./mission-editor-command-catalog";
import { EditingSession } from "./mission-editor-state.models";

const WAYPOINT_MATCH_TOLERANCE = 1e-9;

export function canEditItem(
  items: readonly MissionItem[],
  seq: number,
): boolean {
  if (!Number.isInteger(seq) || seq <= 0 || seq >= items.length - 1)
    return false;

  const item = items[seq];

  if (!item || item.seq !== seq) return false;
  return MISSION_COMMAND_PLACEMENT[item.commandID] !== "fixed";
}

export function sequenceAfterRemoval(
  seq: number | undefined,
  removedSeq: number,
): number | undefined {
  if (seq === undefined || seq === removedSeq) return undefined;
  return seq > removedSeq ? seq - 1 : seq;
}

type DragPositions = {
  seqs: readonly number[];
  from: number;
  to: number;
};

export function calculateSelectedPointAfterDrag({
  seq,
  from,
  to,
}: {
  seq: number | undefined;
  from: number;
  to: number;
}): number | undefined {
  if (seq === undefined) return undefined;
  return calculatePositionAfterDrag(seq, from, to);
}

export function calculateNewCommandPositionAfterDrag({
  seqs,
  from,
  to,
}: DragPositions): number[] {
  return seqs.map((seq) => calculatePositionAfterDrag(seq, from, to));
}

function calculatePositionAfterDrag(
  seq: number,
  from: number,
  to: number,
): number {
  if (seq === from) return to;
  if (from < to && seq > from && seq <= to) return seq - 1;
  if (to < from && seq >= to && seq < from) return seq + 1;
  return seq;
}

export function resequenceItems(items: readonly MissionItem[]): MissionItem[] {
  return items.map((item, seq) => (item.seq === seq ? item : { ...item, seq }));
}

export function insertionSequence(
  session: EditingSession,
  commandID: MissionCommandID,
): number {
  const rtlSeq = session.mission.items.length - 1;
  if (MISSION_COMMAND_PLACEMENT[commandID] !== "list") return rtlSeq;
  if (session.selectedItemSeq === undefined) return rtlSeq;
  return Math.min(session.selectedItemSeq + 1, rtlSeq);
}

export function canPlaceItem(
  commandID: MissionCommandID,
  position: Coordinate | undefined,
): boolean {
  const placement = MISSION_COMMAND_PLACEMENT[commandID];
  if (placement === "list") return true;
  if (placement !== "map" || commandID === MissionCommandID.LAND) return false;
  return !!position;
}

export function supportsSpeedType(
  item: MissionItem,
  params: MissionCommandParams = item.params,
): boolean {
  if (item.commandID !== MissionCommandID.CHANGE_SPEED) return true;
  return params[ChangeSpeedCommandParam.TYPE] === SpeedType.GROUNDSPEED;
}

export function itemPosition(params: MissionCommandParams): Coordinate {
  return {
    latitude: params[PositionCommandParam.LATITUDE],
    longitude: params[PositionCommandParam.LONGITUDE],
  };
}

export function updateTakeoffPosition(
  session: EditingSession,
  item: MissionItem,
  params: MissionCommandParams,
): MissionParams {
  const sessionParams = session.params;
  if (
    item.commandID !== MissionCommandID.TAKEOFF ||
    sessionParams.type !== "rectangular"
  )
    return sessionParams;
  const position = itemPosition(params);
  if (Coordinates.equalCoordinates(itemPosition(item.params), position))
    return sessionParams;
  return { ...sessionParams, takeoffPosition: position };
}

export function updateWaypointSurveyArea(
  session: EditingSession,
  item: MissionItem,
  params: MissionCommandParams,
): readonly GeoCoordinate[] {
  if (item.commandID !== MissionCommandID.WAYPOINT) return session.surveyArea;
  if (session.manualItemSeqs.includes(item.seq)) return session.surveyArea;
  const previous = itemPosition(item.params);
  return session.surveyArea.map((point) => {
    if (
      Math.abs(point.latitude - previous.latitude) >= WAYPOINT_MATCH_TOLERANCE
    )
      return point;
    if (
      Math.abs(point.longitude - previous.longitude) >= WAYPOINT_MATCH_TOLERANCE
    )
      return point;
    return {
      ...itemPosition(params),
      altitude: params[PositionCommandParam.ALTITUDE],
    };
  });
}
