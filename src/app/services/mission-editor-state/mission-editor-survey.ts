import { Coordinates } from "../coordinates";
import {
  distanceBetweenCoordinates,
  rectangularMissionArea,
} from "../mission-geometry";
import {
  MISSION_SEQUENCE_MAX,
  Mission,
  MissionCommandID,
  MissionItem,
  MissionSurveyChanges,
  RectangularMissionParams,
  RectangularSurveyParams,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MISSION_COMMAND_PLACEMENT } from "./mission-editor-command-catalog";
import { itemPosition } from "./mission-editor-items";
import {
  EditingSession,
  ItemLayout,
  RectangularEditingSession,
} from "./mission-editor-state.models";

interface ManualItemGroups {
  positions: MissionItem[];
  actions: Map<MissionItem, MissionItem[]>;
  manualItems: Set<MissionItem>;
}

const RECTANGULAR_GEOMETRY_FIELDS = [
  "width",
  "length",
  "spacing",
  "latitude",
  "longitude",
  "orientation",
] as const;

export function isRectangularSession(
  session: EditingSession | undefined,
): session is RectangularEditingSession {
  return session?.params.type === "rectangular";
}

function haveSameSurveyGeometry(
  previous: RectangularSurveyParams,
  next: RectangularSurveyParams,
): boolean {
  return RECTANGULAR_GEOMETRY_FIELDS.every(
    (field) => previous[field] === next[field],
  );
}

export function haveSameSurveyParams(
  previous: RectangularSurveyParams | undefined,
  next: RectangularSurveyParams | undefined,
): boolean {
  if (previous === next) return true;
  if (!previous || !next) return false;
  if (!haveSameSurveyGeometry(previous, next)) return false;
  if (previous.altitude !== next.altitude || previous.speed !== next.speed)
    return false;
  return Coordinates.equalCoordinates(
    previous.takeoffPosition,
    next.takeoffPosition,
  );
}

function surveyChanges(
  previous: RectangularSurveyParams,
  next: RectangularSurveyParams,
): MissionSurveyChanges {
  return {
    altitude: previous.altitude !== next.altitude ? next.altitude : undefined,
    speed: previous.speed !== next.speed ? next.speed : undefined,
    takeoffPosition: next.takeoffPosition ?? next,
  };
}

function findClosestWaypoint(
  item: MissionItem,
  waypoints: readonly MissionItem[],
): MissionItem | undefined {
  const position = itemPosition(item.params);
  let closest: MissionItem | undefined;
  let closestDistance = Number.POSITIVE_INFINITY;
  for (const waypoint of waypoints) {
    const distance = distanceBetweenCoordinates(
      position,
      itemPosition(waypoint.params),
    );
    if (distance >= closestDistance) continue;
    closest = waypoint;
    closestDistance = distance;
  }
  return closest;
}

function groupManualItems(
  session: EditingSession,
  generated: Mission,
): ManualItemGroups {
  const manualSequences = new Set(session.manualItemSeqs);
  const generatedByCommand = new Map(
    generated.items.map((item) => [item.commandID, item]),
  );
  const waypoints = generated.items.filter(
    (item) => item.commandID === MissionCommandID.WAYPOINT,
  );
  const groups: ManualItemGroups = {
    positions: [],
    actions: new Map(),
    manualItems: new Set(),
  };
  let anchor = generated.items[0];
  let needsWaypointMatch = false;
  for (const item of session.mission.items) {
    if (!manualSequences.has(item.seq)) {
      if (item.commandID === MissionCommandID.RTL) continue;
      needsWaypointMatch = item.commandID === MissionCommandID.WAYPOINT;
      anchor = needsWaypointMatch
        ? item
        : (generatedByCommand.get(item.commandID) ?? generated.items[0]);
      continue;
    }
    groups.manualItems.add(item);
    if (MISSION_COMMAND_PLACEMENT[item.commandID] === "map") {
      groups.positions.push(item);
      needsWaypointMatch = false;
      anchor = item;
      continue;
    }
    if (needsWaypointMatch) {
      anchor = findClosestWaypoint(anchor, waypoints) ?? anchor;
      needsWaypointMatch = false;
    }
    const actions = groups.actions.get(anchor) ?? [];
    actions.push(item);
    groups.actions.set(anchor, actions);
  }
  return groups;
}

function mergeManualItems(
  session: RectangularEditingSession,
  generated: Mission,
): ItemLayout {
  if (session.manualItemSeqs.length === 0)
    return { items: generated.items, manualItemSeqs: [] };

  const groups = groupManualItems(session, generated);
  const ordered = [
    ...generated.items.slice(0, -1),
    ...groups.positions,
  ].flatMap((item) => [item, ...(groups.actions.get(item) ?? [])]);
  ordered.push(generated.items[generated.items.length - 1]);
  const selected = session.mission.items[session.selectedItemSeq ?? -1];
  const items: MissionItem[] = [];
  const manualItemSeqs: number[] = [];
  let selectedItemSeq: number | undefined;
  for (const [seq, item] of ordered.entries()) {
    if (item === selected) selectedItemSeq = seq;
    if (!groups.manualItems.has(item)) {
      items.push(item.seq === seq ? item : { ...item, seq });
      continue;
    }
    manualItemSeqs.push(seq);
    items.push(item.seq === seq ? item : { ...item, seq });
  }
  return { items, manualItemSeqs, selectedItemSeq };
}

function updateSurveyItems(
  missionService: MissionService,
  items: MissionItem[],
  changes: MissionSurveyChanges,
  onlySequences?: readonly number[],
): MissionItem[] | undefined {
  const candidates = onlySequences?.map((seq) => items[seq]) ?? items;
  if (candidates.length === 0) return items;
  const updated = items.slice();
  for (const item of candidates) {
    const next = missionService.updateMissionItemFromSurvey(item, changes);
    if (!next) return undefined;
    updated[item.seq] = next;
  }
  return updated;
}

export function createSurveySession(
  missionService: MissionService,
  session: RectangularEditingSession,
  params: RectangularMissionParams,
): EditingSession | undefined {
  if (!haveSameSurveyGeometry(session.params, params))
    return regenerateSurveySession(missionService, session, params);

  const items = updateSurveyItems(
    missionService,
    session.mission.items,
    surveyChanges(session.params, params),
  );
  if (!items) return undefined;
  const surveyArea =
    session.params.altitude === params.altitude
      ? session.surveyArea
      : session.surveyArea.map((point) => ({
          ...point,
          altitude: params.altitude,
        }));
  return {
    ...session,
    params,
    mission: { ...session.mission, items },
    surveyArea,
  };
}

function regenerateSurveySession(
  missionService: MissionService,
  session: RectangularEditingSession,
  params: RectangularMissionParams,
): EditingSession | undefined {
  const generated = missionService.createRectangularMission(params);
  if (!generated) return undefined;
  const layout: ItemLayout = mergeManualItems(session, generated);
  if (layout.items.length - 1 > MISSION_SEQUENCE_MAX) return undefined;
  const items = updateSurveyItems(
    missionService,
    layout.items,
    surveyChanges(session.params, params),
    layout.manualItemSeqs,
  );
  if (!items) return undefined;
  return {
    ...session,
    params,
    mission: { ...session.mission, items },
    manualItemSeqs: layout.manualItemSeqs,
    selectedItemSeq: layout.selectedItemSeq,
    surveyArea: rectangularMissionArea(params),
  };
}
