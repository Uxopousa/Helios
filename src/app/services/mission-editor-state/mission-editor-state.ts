import { computed, inject, Injectable, signal } from "@angular/core";

import { hasText } from "../../core/validation/code-validation";
import {
  rectangularMissionArea,
  distanceBetweenCoordinates,
} from "../mission-geometry";
import {
  GeoCoordinate,
  Mission,
  MissionCommandID,
  PositionCommandParam,
  ChangeSpeedCommandParam,
  ImageCaptureCommandParam,
  SPEED_CHANGE_VALUE,
  PHOTO_CAPTURE_SINGLE_IMAGE_COUNT,
  PHOTO_CAPTURE_FIRST_SEQUENCE,
  PHOTO_CAPTURE_UNUSED_SEQUENCE,
  SpeedType,
  MissionCommandParams,
  MISSION_SEQUENCE_MAX,
  MissionParams,
  RectangularSurveyParams,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MISSION_COMMAND_PLACEMENT } from "./mission-command-placement";

const DEFAULT_POSITION_ALTITUDE_METERS = 0;
const HISTORY_GROUP_DELAY_MS = 500;

interface EditingSession {
  mission: Mission;
  params: MissionParams;
  selectedItemSeq?: number;
  manualItemSeqs: readonly number[];
  surveyArea: readonly GeoCoordinate[];
}

function nextCaptureSequence(items: Mission["items"]): number {
  return (
    items
      .filter((item) => item.commandID === MissionCommandID.IMAGE_START_CAPTURE)
      .reduce(
        (sequence, item) =>
          Math.max(sequence, item.params[ImageCaptureCommandParam.SEQUENCE]),
        PHOTO_CAPTURE_UNUSED_SEQUENCE,
      ) + PHOTO_CAPTURE_FIRST_SEQUENCE
  );
}

function mergeManualItems(
  session: EditingSession,
  generated: Mission,
): {
  items: Mission["items"];
  manualItemSeqs: number[];
  selectedItemSeq?: number;
} {
  const manual = new Set(
    session.mission.items.filter((item) =>
      session.manualItemSeqs.includes(item.seq),
    ),
  );
  const waypoints = generated.items.filter(
    (item) => item.commandID === MissionCommandID.WAYPOINT,
  );
  const actions = new Map<Mission["items"][number], Mission["items"]>();
  const positions: Mission["items"] = [];
  let anchor = generated.items[0];
  for (const item of session.mission.items) {
    if (manual.has(item)) {
      if (MISSION_COMMAND_PLACEMENT[item.commandID] === "map") {
        positions.push(item);
        anchor = item;
      } else {
        const group = actions.get(anchor) ?? [];
        group.push(item);
        actions.set(anchor, group);
      }
    } else if (item.commandID === MissionCommandID.WAYPOINT) {
      const position = {
        latitude: item.params[PositionCommandParam.LATITUDE],
        longitude: item.params[PositionCommandParam.LONGITUDE],
      };
      anchor = waypoints.reduce((closest, candidate) =>
        distanceBetweenCoordinates(position, {
          latitude: candidate.params[PositionCommandParam.LATITUDE],
          longitude: candidate.params[PositionCommandParam.LONGITUDE],
        }) <
        distanceBetweenCoordinates(position, {
          latitude: closest.params[PositionCommandParam.LATITUDE],
          longitude: closest.params[PositionCommandParam.LONGITUDE],
        })
          ? candidate
          : closest,
      );
    } else if (item.commandID !== MissionCommandID.RTL) {
      anchor =
        generated.items.find(
          (candidate) => candidate.commandID === item.commandID,
        ) ?? generated.items[0];
    }
  }
  const items = [...generated.items.slice(0, -1), ...positions].flatMap(
    (item) => [item, ...(actions.get(item) ?? [])],
  );
  items.push(generated.items[generated.items.length - 1]);
  const selected = session.mission.items.find(
    (item) => item.seq === session.selectedItemSeq,
  );
  const selectedIndex = selected ? items.indexOf(selected) : -1;
  return {
    items,
    manualItemSeqs: items.flatMap((item, index) =>
      manual.has(item) ? [index] : [],
    ),
    selectedItemSeq: selectedIndex >= 0 ? selectedIndex : undefined,
  };
}

@Injectable({ providedIn: "root" })
export class MissionEditorState {
  readonly loadError = computed(() => this.loadErrorState());
  readonly surveyArea = computed(() => this.session()?.surveyArea);
  readonly canUndo = computed(() => this.history().length > 0);
  readonly mission = computed(() => this.session()?.mission);
  readonly params = computed(() => this.session()?.params);
  readonly selectedItem = computed(() => {
    const session = this.session();
    return session?.mission.items.find(
      (item) => item.seq === session.selectedItemSeq,
    );
  });

  private readonly missionService = inject(MissionService);
  private readonly loadErrorState = signal<string | undefined>(undefined);
  private readonly history = signal<readonly EditingSession[]>([]);
  private readonly session = signal<EditingSession | undefined>(undefined);
  private fieldEditActive = false;
  private lastFieldEditAt?: number;

  startEditing(mission: Mission, params: MissionParams): boolean {
    const error = this.missionValidationError(mission);
    if (error) {
      this.loadErrorState.set(`No se puede abrir esta misión: ${error}`);
      return false;
    }
    this.loadErrorState.set(undefined);
    this.endFieldEdit();
    this.history.set([]);
    this.session.set({
      ...structuredClone({ mission, params }),
      manualItemSeqs: [],
      surveyArea:
        params.type === "rectangular" ? rectangularMissionArea(params) : [],
    });
    return true;
  }

  isCurrentMissionValid(): boolean {
    return this.missionValidationError(this.mission()) === undefined;
  }

  beginFieldEdit(): void {
    this.fieldEditActive = true;
    this.lastFieldEditAt = undefined;
  }

  endFieldEdit(): void {
    this.fieldEditActive = false;
    this.lastFieldEditAt = undefined;
  }

  undo(): void {
    this.lastFieldEditAt = undefined;
    const history = this.history();
    const previous = history.at(-1);
    if (!previous) return;
    this.history.set(history.slice(0, -1));
    this.session.set(previous);
  }

  selectItem(seq: number | undefined): void {
    if (seq !== this.session()?.selectedItemSeq) this.endFieldEdit();
    this.session.update((session) => {
      if (!session) return undefined;
      const selectedItemSeq = session.mission.items.some(
        (item) => item.seq === seq,
      )
        ? seq
        : undefined;
      return { ...session, selectedItemSeq };
    });
  }

  renameMission(name: string): void {
    if (!hasText(name)) return;
    this.updateMission(
      (session) =>
        !session || session.mission.name === name
          ? session
          : {
              ...session,
              mission: { ...session.mission, name },
              params: { ...session.params, name },
            },
      true,
    );
  }

  updateRectangularParams(changes: RectangularSurveyParams): boolean {
    let applied = false;
    this.updateMission((session) => {
      if (!session || session.params.type !== "rectangular") return session;
      const previous = session.params;
      const params = { ...previous, ...changes };
      let generated: Mission;
      try {
        generated = this.missionService.createRectangularMission(params);
      } catch {
        return session;
      }
      applied = true;
      if (
        Object.entries(changes).every(([key, value]) =>
          key === "takeoffPosition"
            ? previous.takeoffPosition?.latitude ===
                params.takeoffPosition?.latitude &&
              previous.takeoffPosition?.longitude ===
                params.takeoffPosition?.longitude
            : previous[key as keyof RectangularSurveyParams] === value,
        )
      )
        return session;
      const geometryFields: (keyof RectangularSurveyParams)[] = [
        "width",
        "length",
        "spacing",
        "latitude",
        "longitude",
        "orientation",
      ];
      const regenerate = geometryFields.some(
        (key) => previous[key] !== params[key],
      );
      let manualItemSeqs = session.manualItemSeqs;
      let selectedItemSeq = session.selectedItemSeq;
      let items = session.mission.items;
      let surveyArea = session.surveyArea;
      if (regenerate) {
        surveyArea = rectangularMissionArea(params);
        const merged = mergeManualItems(session, generated);
        items = merged.items;
        manualItemSeqs = merged.manualItemSeqs;
        selectedItemSeq = merged.selectedItemSeq;
        if (items.length - 1 > MISSION_SEQUENCE_MAX) {
          applied = false;
          return session;
        }
      }
      items = items.map((item, seq) => {
        const itemParams = { ...item.params };
        if (item.commandID === MissionCommandID.TAKEOFF) {
          const takeoff = params.takeoffPosition ?? params;
          itemParams[PositionCommandParam.LATITUDE] = takeoff.latitude;
          itemParams[PositionCommandParam.LONGITUDE] = takeoff.longitude;
        }
        if (
          previous.altitude !== params.altitude &&
          [
            MissionCommandID.TAKEOFF,
            MissionCommandID.WAYPOINT,
            MissionCommandID.LOITER_TIME,
          ].includes(item.commandID)
        )
          itemParams[PositionCommandParam.ALTITUDE] = params.altitude;
        if (
          previous.speed !== params.speed &&
          item.commandID === MissionCommandID.CHANGE_SPEED
        )
          itemParams[ChangeSpeedCommandParam.SPEED] = params.speed;
        return { ...item, seq, params: itemParams };
      });
      return {
        ...session,
        params,
        mission: { ...session.mission, items },
        manualItemSeqs,
        selectedItemSeq,
        surveyArea:
          previous.altitude !== params.altitude
            ? surveyArea.map((point) => ({
                ...point,
                altitude: params.altitude,
              }))
            : surveyArea,
      };
    }, true);
    return applied;
  }

  canDeleteItem(seq: number): boolean {
    return this.canReorderItem(seq);
  }

  deleteItem(seq: number): void {
    this.updateMission((session) => {
      if (!session || !this.canDeleteItem(seq)) return session;
      const selected = session.mission.items.find(
        (item) => item.seq === session.selectedItemSeq,
      );
      const remaining = session.mission.items.filter(
        (item) => item.seq !== seq,
      );
      const selectedIndex = selected ? remaining.indexOf(selected) : -1;
      return {
        ...session,
        mission: {
          ...session.mission,
          items: remaining.map((item, seq) =>
            item.seq === seq ? item : { ...item, seq },
          ),
        },
        selectedItemSeq: selectedIndex >= 0 ? selectedIndex : undefined,
        manualItemSeqs: session.manualItemSeqs
          .filter((itemSeq) => itemSeq !== seq)
          .map((itemSeq) => (itemSeq > seq ? itemSeq - 1 : itemSeq)),
      };
    });
  }

  updateItemParams(
    seq: number,
    changes: Partial<MissionCommandParams>,
  ): boolean {
    let applied = false;
    this.updateMission((session) => {
      if (!session) return session;
      const index = session.mission.items.findIndex((item) => item.seq === seq);
      if (index < 0) return session;
      const item = session.mission.items[index];
      const params = { ...item.params, ...changes };
      if (item.commandID === MissionCommandID.IMAGE_START_CAPTURE) {
        params[ImageCaptureCommandParam.SEQUENCE] =
          params[ImageCaptureCommandParam.COUNT] !==
          PHOTO_CAPTURE_SINGLE_IMAGE_COUNT
            ? PHOTO_CAPTURE_UNUSED_SEQUENCE
            : item.params[ImageCaptureCommandParam.COUNT] ===
                  PHOTO_CAPTURE_SINGLE_IMAGE_COUNT &&
                item.params[ImageCaptureCommandParam.SEQUENCE] >=
                  PHOTO_CAPTURE_FIRST_SEQUENCE
              ? item.params[ImageCaptureCommandParam.SEQUENCE]
              : nextCaptureSequence(session.mission.items);
      }
      if (
        item.commandID === MissionCommandID.CHANGE_SPEED &&
        params[ChangeSpeedCommandParam.TYPE] !== Number(SpeedType.GROUNDSPEED)
      )
        return session;
      if (!this.missionService.buildMissionItem({ ...item, params }))
        return session;
      applied = true;
      if (
        Object.entries(params).every(([parameter, value]) =>
          Object.is(
            item.params[parameter as keyof MissionCommandParams],
            value,
          ),
        )
      )
        return session;
      const items = [...session.mission.items];
      items[index] = { ...item, params };
      const tolerance = 1e-9;
      const surveyArea =
        item.commandID === MissionCommandID.WAYPOINT &&
        !session.manualItemSeqs.includes(seq)
          ? session.surveyArea.map((point) =>
              Math.abs(
                point.latitude - item.params[PositionCommandParam.LATITUDE],
              ) < tolerance &&
              Math.abs(
                point.longitude - item.params[PositionCommandParam.LONGITUDE],
              ) < tolerance
                ? {
                    latitude: params[PositionCommandParam.LATITUDE],
                    longitude: params[PositionCommandParam.LONGITUDE],
                    altitude: params[PositionCommandParam.ALTITUDE],
                  }
                : point,
            )
          : session.surveyArea;
      const missionParams =
        item.commandID === MissionCommandID.TAKEOFF &&
        session.params.type === "rectangular" &&
        (params[PositionCommandParam.LATITUDE] !==
          item.params[PositionCommandParam.LATITUDE] ||
          params[PositionCommandParam.LONGITUDE] !==
            item.params[PositionCommandParam.LONGITUDE])
          ? {
              ...session.params,
              takeoffPosition: {
                latitude: params[PositionCommandParam.LATITUDE],
                longitude: params[PositionCommandParam.LONGITUDE],
              },
            }
          : session.params;
      return {
        ...session,
        params: missionParams,
        mission: { ...session.mission, items },
        surveyArea,
      };
    }, true);
    return applied;
  }

  addWaypoint(position: Pick<GeoCoordinate, "latitude" | "longitude">): void {
    this.addItem(MissionCommandID.WAYPOINT, position);
  }

  addItem(
    commandID: MissionCommandID,
    position?: Pick<GeoCoordinate, "latitude" | "longitude">,
  ): void {
    const placement = MISSION_COMMAND_PLACEMENT[commandID];
    if (
      !placement ||
      placement === "fixed" ||
      commandID === MissionCommandID.LAND ||
      (placement === "map" && !position)
    )
      return;
    this.updateMission((session) => {
      if (!session) return session;
      const original = session.mission.items;
      const rtlIndex = original.findIndex(
        (item) => item.commandID === MissionCommandID.RTL,
      );
      if (
        rtlIndex < 1 ||
        original.length > MISSION_SEQUENCE_MAX ||
        original[0].commandID !== MissionCommandID.TAKEOFF
      )
        return session;
      const params: Partial<MissionCommandParams> = {};
      if (placement === "map" && position) {
        params[PositionCommandParam.LATITUDE] = position.latitude;
        params[PositionCommandParam.LONGITUDE] = position.longitude;
        params[PositionCommandParam.ALTITUDE] =
          session.params.type === "rectangular"
            ? session.params.altitude
            : ([...original]
                .reverse()
                .find(
                  (item) =>
                    MISSION_COMMAND_PLACEMENT[item.commandID] === "map" ||
                    item.commandID === MissionCommandID.TAKEOFF,
                )?.params[PositionCommandParam.ALTITUDE] ??
              DEFAULT_POSITION_ALTITUDE_METERS);
      }
      if (commandID === MissionCommandID.CHANGE_SPEED) {
        params[ChangeSpeedCommandParam.TYPE] = SpeedType.GROUNDSPEED;
        params[ChangeSpeedCommandParam.SPEED] =
          session.params.type === "rectangular"
            ? session.params.speed
            : SPEED_CHANGE_VALUE.KEEP_CURRENT;
      }
      if (commandID === MissionCommandID.IMAGE_START_CAPTURE) {
        params[ImageCaptureCommandParam.SEQUENCE] =
          nextCaptureSequence(original);
      }
      const command = this.missionService.buildMissionCommandFromParams(
        commandID,
        params,
      );
      if (!command) return session;
      const selectedIndex = original.findIndex(
        (item) => item.seq === session.selectedItemSeq,
      );
      const insertionIndex =
        placement === "list" && selectedIndex >= 0
          ? Math.min(selectedIndex + 1, rtlIndex)
          : rtlIndex;
      const item = {
        seq: insertionIndex,
        commandID,
        systemID: original[0].systemID,
        componentID: original[0].componentID,
        params: { ...command.params },
      };
      const items = [...original];
      items.splice(insertionIndex, 0, item);
      return {
        ...session,
        mission: {
          ...session.mission,
          items: items.map((item, seq) =>
            item.seq === seq ? item : { ...item, seq },
          ),
        },
        selectedItemSeq: insertionIndex,
        manualItemSeqs: [
          ...session.manualItemSeqs.map((seq) =>
            seq >= insertionIndex ? seq + 1 : seq,
          ),
          insertionIndex,
        ],
      };
    });
  }

  canReorderTo(index: number): boolean {
    const items = this.mission()?.items;
    return (
      !!items &&
      Number.isInteger(index) &&
      index > 0 &&
      index < items.length - 1
    );
  }

  canReorderItem(seq: number): boolean {
    const item = this.mission()?.items.find((item) => item.seq === seq);
    return (
      !!item &&
      this.canReorderTo(seq) &&
      item.commandID !== MissionCommandID.TAKEOFF &&
      item.commandID !== MissionCommandID.RTL
    );
  }

  reorderItems(previousIndex: number, currentIndex: number): void {
    this.updateMission((session) => {
      if (!session || previousIndex === currentIndex) return session;
      const original = session.mission.items;
      if (
        !Number.isInteger(previousIndex) ||
        !Number.isInteger(currentIndex) ||
        previousIndex < 0 ||
        currentIndex < 0 ||
        previousIndex >= original.length ||
        currentIndex >= original.length
      )
        return session;

      if (
        !this.canReorderItem(original[previousIndex].seq) ||
        !this.canReorderTo(currentIndex)
      )
        return session;

      const selectedItem = original.find(
        (item) => item.seq === session.selectedItemSeq,
      );
      const reordered = [...original];
      const [moved] = reordered.splice(previousIndex, 1);
      reordered.splice(currentIndex, 0, moved);
      const items = reordered.map((item, seq) =>
        item.seq === seq ? item : { ...item, seq },
      );
      return {
        ...session,
        mission: { ...session.mission, items },
        selectedItemSeq: selectedItem
          ? reordered.indexOf(selectedItem)
          : undefined,
        manualItemSeqs: reordered.flatMap((item, seq) =>
          session.manualItemSeqs.includes(item.seq) ? [seq] : [],
        ),
      };
    });
  }
  private missionValidationError(
    mission: Mission | undefined,
  ): string | undefined {
    if (!mission || !this.missionService.isValidMission(mission))
      return "debe contener items válidos, empezar con despegue y terminar con RTL.";
    if (
      mission.items.some(
        (item) =>
          item.commandID === MissionCommandID.CHANGE_SPEED &&
          item.params[ChangeSpeedCommandParam.TYPE] !==
            Number(SpeedType.GROUNDSPEED),
      )
    )
      return "solo se admite velocidad respecto al suelo.";
    return undefined;
  }

  private updateMission(
    update: (session: EditingSession | undefined) => EditingSession | undefined,
    groupFieldEdit = false,
  ): void {
    if (!groupFieldEdit) this.lastFieldEditAt = undefined;
    const previous = this.session();
    const next = update(previous);
    if (
      previous &&
      next &&
      (previous.mission !== next.mission || previous.params !== next.params)
    ) {
      const now = Date.now();
      const extendGroup =
        groupFieldEdit &&
        this.fieldEditActive &&
        this.lastFieldEditAt !== undefined &&
        now >= this.lastFieldEditAt &&
        now - this.lastFieldEditAt < HISTORY_GROUP_DELAY_MS;
      if (!extendGroup)
        this.history.update((history) => [...history, previous]);
      this.lastFieldEditAt =
        groupFieldEdit && this.fieldEditActive ? now : undefined;
    }
    this.session.set(next);
  }
}
