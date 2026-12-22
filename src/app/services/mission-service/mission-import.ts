import { missionItemFrame } from "./mission-export";
import {
  DEFAULT_COMPONENT_ID,
  DEFAULT_SYSTEM_ID,
  MISSION_COMMAND_PARAM_INDICES,
  Mission,
  MissionCommandParams,
  MissionItem,
} from "./mission-models";

const WAYPOINTS_HEADER = "QGC WPL 110";
const PLAN_FILE_TYPE = "Plan";
const WAYPOINT_COLUMN_COUNT = 12;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value instanceof Object && !Array.isArray(value);
}

function readNumber(value: unknown): number | undefined {
  if (value === undefined) return undefined;
  const number = value ?? Number.NaN;
  return typeof number === "number" ? number : undefined;
}

function readParameters(values: unknown): MissionCommandParams | undefined {
  if (
    !Array.isArray(values) ||
    values.length !== MISSION_COMMAND_PARAM_INDICES.length
  )
    return undefined;
  const numbers = values.map(readNumber);
  if (numbers.some((value) => value === undefined)) return undefined;
  return Object.fromEntries(
    MISSION_COMMAND_PARAM_INDICES.map((index, position) => [
      index,
      numbers[position],
    ]),
  ) as MissionCommandParams;
}

function readPlanItem(value: unknown, seq: number): MissionItem | undefined {
  if (!isRecord(value) || value["type"] !== "SimpleItem") return undefined;
  const command = value["command"];
  if (typeof command !== "number") return undefined;
  if (value["frame"] !== missionItemFrame(command)) return undefined;
  const params = readParameters(value["params"]);
  if (!params) return undefined;
  return {
    seq,
    systemID: DEFAULT_SYSTEM_ID,
    componentID: DEFAULT_COMPONENT_ID,
    commandID: command,
    params,
  };
}

function parsePlan(content: string, name: string): Mission | undefined {
  const plan: unknown = JSON.parse(content);
  if (!isRecord(plan) || plan["fileType"] !== PLAN_FILE_TYPE) return undefined;
  const mission = plan["mission"];
  if (!isRecord(mission) || !Array.isArray(mission["items"])) return undefined;
  const items: (MissionItem | undefined)[] = mission["items"].map(readPlanItem);
  if (items.some((item) => !item)) return undefined;
  return { name, items: items.filter((item): item is MissionItem => !!item) };
}

function parseWaypointNumber(value: string): number | undefined {
  if (value === "NaN") return Number.NaN;
  if (!value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function parseWaypointLine(line: string, seq: number): MissionItem | undefined {
  const columns = line.split("\t");
  if (columns.length !== WAYPOINT_COLUMN_COUNT) return undefined;
  const values = columns.map(parseWaypointNumber);
  if (values.some((value) => value === undefined)) return undefined;
  const [itemSeq, , frame, commandID, ...rest] = values as number[];
  if (itemSeq !== seq) return undefined;
  if (frame !== missionItemFrame(commandID)) return undefined;
  const params = readParameters(
    rest.slice(0, MISSION_COMMAND_PARAM_INDICES.length),
  );
  if (!params) return undefined;
  return {
    seq,
    systemID: DEFAULT_SYSTEM_ID,
    componentID: DEFAULT_COMPONENT_ID,
    commandID,
    params,
  };
}

function parseWaypoints(content: string, name: string): Mission | undefined {
  const [header, ...lines] = content.trim().split(/\r?\n/);
  if (header !== WAYPOINTS_HEADER || lines.length === 0) return undefined;
  const items = lines.map(parseWaypointLine);
  if (items.some((item) => !item)) return undefined;
  return { name, items: items.filter((item): item is MissionItem => !!item) };
}

export function importMissionFile(
  filename: string,
  content: string,
): Mission | undefined {
  const extension = filename.match(/\.([^.]+)$/)?.[1]?.toLowerCase();
  const name = filename.replace(/\.[^.]+$/, "").trim();
  if (!name) return undefined;
  try {
    if (extension === "plan") return parsePlan(content, name);
    if (extension === "waypoints") return parseWaypoints(content, name);
  } catch {
    return undefined;
  }
  return undefined;
}
