import {
  Coordinates,
  type Coordinate,
  type GeoCoordinate,
} from "../coordinates";
import {
  distanceBetweenCoordinates,
  polygonMissionArea,
  rectangularMissionArea,
} from "../mission-geometry";
import {
  MISSION_SEQUENCE_MAX,
  Mission,
  MissionCommandID,
  MissionItem,
  MissionSurveyChanges,
  type PolygonMissionParams,
  RectangularMissionParams,
  RectangularSurveyParams,
  type SurveySettings,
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

const SURVEY_SETTING_FIELDS = [
  "orientation",
  "altitude",
  "spacing",
  "speed",
] as const;

export function haveSameSurveySettings(
  previous: SurveySettings | undefined,
  next: SurveySettings | undefined,
): boolean {
  if (previous === next) return true;
  if (!previous || !next) return false;
  return SURVEY_SETTING_FIELDS.every(
    (field) => previous[field] === next[field],
  );
}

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
  previous: RectangularSurveyParams | PolygonMissionParams,
  next: RectangularSurveyParams | PolygonMissionParams,
): MissionSurveyChanges {
  return {
    altitude: previous.altitude !== next.altitude ? next.altitude : undefined,
    speed: previous.speed !== next.speed ? next.speed : undefined,
    takeoffPosition: surveyTakeoffPosition(next),
  };
}

function surveyTakeoffPosition(
  params: RectangularSurveyParams | PolygonMissionParams,
): Coordinate {
  if ("type" in params) return params.takeoffPosition;
  return params.takeoffPosition ?? params;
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

function generatedWaypoints(generated: Mission): MissionItem[] {
  return generated.items.filter(
    (item) => item.commandID === MissionCommandID.WAYPOINT,
  );
}

function groupManualItems(
  session: EditingSession,
  generated: Mission,
): ManualItemGroups {
  const manualSequences = new Set(session.manualItemSeqs);
  const generatedByCommand = new Map(
    generated.items.map((item) => [item.commandID, item]),
  );
  const waypoints = generatedWaypoints(generated);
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
      if (needsWaypointMatch) {
        anchor = item;
      } else {
        anchor = generatedByCommand.get(item.commandID) ?? generated.items[0];
      }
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

function replacementForSelectedItem(
  selected: MissionItem,
  generated: Mission,
): MissionItem | undefined {
  if (selected.commandID === MissionCommandID.WAYPOINT)
    return findClosestWaypoint(selected, generatedWaypoints(generated));

  return generated.items.find((item) => item.commandID === selected.commandID);
}

function selectedItemSequence(
  session: EditingSession,
  generated: Mission,
  ordered: readonly MissionItem[],
): number | undefined {
  const selected = session.mission.items[session.selectedItemSeq ?? -1];
  if (!selected) return undefined;

  const preservedIndex = ordered.indexOf(selected);
  if (preservedIndex >= 0) return preservedIndex;

  const replacement = replacementForSelectedItem(selected, generated);
  if (!replacement) return undefined;

  const replacementIndex = ordered.indexOf(replacement);
  return replacementIndex >= 0 ? replacementIndex : undefined;
}

function mergeManualItems(
  session: EditingSession,
  generated: Mission,
): ItemLayout {
  if (session.manualItemSeqs.length === 0)
    return {
      items: generated.items,
      manualItemSeqs: [],
      selectedItemSeq: selectedItemSequence(
        session,
        generated,
        generated.items,
      ),
    };

  const groups = groupManualItems(session, generated);
  const ordered = [
    ...generated.items.slice(0, -1),
    ...groups.positions,
  ].flatMap((item) => [item, ...(groups.actions.get(item) ?? [])]);
  ordered.push(generated.items[generated.items.length - 1]);
  const items: MissionItem[] = [];
  const manualItemSeqs: number[] = [];
  for (const [seq, item] of ordered.entries()) {
    if (groups.manualItems.has(item)) manualItemSeqs.push(seq);
    items.push(item.seq === seq ? item : { ...item, seq });
  }
  return {
    items,
    manualItemSeqs,
    selectedItemSeq: selectedItemSequence(session, generated, ordered),
  };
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

function finishSurveyRegeneration(
  session: EditingSession,
  params: PolygonMissionParams | RectangularMissionParams,
  layout: ItemLayout,
  surveyArea: readonly GeoCoordinate[],
): EditingSession | undefined {
  if (layout.items.length - 1 > MISSION_SEQUENCE_MAX) return undefined;
  return {
    ...session,
    params,
    mission: { ...session.mission, items: layout.items },
    manualItemSeqs: layout.manualItemSeqs,
    selectedItemSeq: layout.selectedItemSeq,
    surveyArea,
  };
}

export function createPolygonSurveySession(
  missionService: MissionService,
  session: EditingSession,
  params: PolygonMissionParams,
): EditingSession | undefined {
  if (session.params.type !== "polygon") return undefined;
  if (
    Coordinates.equalCoordinateLists(
      session.params.vertices,
      params.vertices,
    ) &&
    haveSameSurveySettings(session.params, params)
  )
    return session;

  const surveyArea = polygonMissionArea(params.vertices, params.altitude);
  if (!surveyArea) return undefined;
  const generated = missionService.createPolygonMission(params);
  if (!generated) return undefined;

  const layout = mergeManualItems(session, generated);
  let items = layout.items;
  if (
    session.params.altitude !== params.altitude ||
    session.params.speed !== params.speed
  ) {
    const updated = updateSurveyItems(
      missionService,
      items,
      surveyChanges(session.params, params),
      layout.manualItemSeqs,
    );
    if (!updated) return undefined;
    items = updated;
  }
  return finishSurveyRegeneration(
    session,
    params,
    { ...layout, items },
    surveyArea,
  );
}

function regenerateSurveySession(
  missionService: MissionService,
  session: RectangularEditingSession,
  params: RectangularMissionParams,
): EditingSession | undefined {
  const generated = missionService.createRectangularMission(params);
  if (!generated) return undefined;
  const layout = mergeManualItems(session, generated);
  const items = updateSurveyItems(
    missionService,
    layout.items,
    surveyChanges(session.params, params),
    layout.manualItemSeqs,
  );
  if (!items) return undefined;
  return finishSurveyRegeneration(
    session,
    params,
    { ...layout, items },
    rectangularMissionArea(params),
  );
}
