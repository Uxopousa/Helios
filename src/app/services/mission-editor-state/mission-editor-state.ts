import { computed, inject, signal, Injectable } from "@angular/core";

import { hasText } from "../../core/validation/code-validation";
import { Coordinate, type GeoCoordinate } from "../coordinates";
import {
  movePolygonVertex,
  polygonMissionArea,
  rectangularMissionArea,
} from "../mission-geometry";
import {
  MISSION_SEQUENCE_MAX,
  PHOTO_CAPTURE_FIRST_SEQUENCE,
  PHOTO_CAPTURE_UNUSED_SEQUENCE,
  ChangeSpeedCommandParam,
  ImageCaptureCommandParam,
  Mission,
  MissionCommandID,
  MissionCommandParams,
  MissionItem,
  MissionParams,
  PositionCommandParam,
  RectangularSurveyParams,
  SurveySettings,
} from "../mission-service/mission-models";
import { MissionService } from "../mission-service/mission-service";

import { MISSION_COMMAND_PLACEMENT } from "./mission-editor-command-catalog";
import {
  canEditItem,
  canPlaceItem,
  insertionSequence,
  resequenceItems,
  calculateSelectedPointAfterDrag,
  sequenceAfterRemoval,
  supportsSpeedType,
  updateTakeoffPosition,
  updateWaypointSurveyArea,
  calculateNewCommandPositionAfterDrag,
} from "./mission-editor-items";
import { EditingSession } from "./mission-editor-state.models";
import {
  createPolygonSurveySession,
  createSurveySession,
  haveSameSurveyParams,
  haveSameSurveySettings,
  isRectangularSession,
} from "./mission-editor-survey";

const HISTORY_GROUP_DELAY_MS = 500;

function surveyAreaFor(params: MissionParams): GeoCoordinate[] {
  switch (params.type) {
    case "rectangular":
      return rectangularMissionArea(params);
    case "polygon":
      return polygonMissionArea(params.vertices, params.altitude) ?? [];
    default:
      return [];
  }
}

@Injectable({ providedIn: "root" })
export class MissionEditorState {
  readonly loadError = computed(() => this.loadErrorState());
  readonly surveyArea = computed(() => this.session()?.surveyArea);
  readonly canUndo = computed(() => this.history().length > 0);
  readonly mission = computed(() => this.session()?.mission);
  readonly params = computed(() => this.session()?.params);
  readonly selectedItem = computed(() =>
    this.findItem(this.session()?.selectedItemSeq),
  );

  private readonly missionService = inject(MissionService);
  private readonly loadErrorState = signal<string | undefined>(undefined);
  private readonly history = signal<readonly EditingSession[]>([]);
  private readonly session = signal<EditingSession | undefined>(undefined);
  private fieldEditActive = false;
  private lastFieldEditAt?: number;

  clearSession(): void {
    this.endFieldEdit();
    this.loadErrorState.set(undefined);
    this.history.set([]);
    this.session.set(undefined);
  }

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
      surveyArea: surveyAreaFor(params),
    });
    return true;
  }

  startBlankMission(
    name: string,
    takeoffPosition: Coordinate,
    altitude: number,
  ): boolean {
    const mission = this.missionService.createBlankMission(
      name,
      takeoffPosition,
      altitude,
    );
    return (
      !!mission &&
      this.startEditing(mission, { type: "blank", name: mission.name })
    );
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
    const session = this.session();
    if (!session) return;
    if (seq !== session.selectedItemSeq) this.endFieldEdit();
    const selectedItemSeq = this.findItem(seq)?.seq;
    if (selectedItemSeq === session.selectedItemSeq) return;
    this.session.set({ ...session, selectedItemSeq });
  }

  renameMission(name: string): void {
    const session = this.session();
    if (!session || !hasText(name) || session.mission.name === name) return;
    this.commitSession(
      {
        ...session,
        mission: { ...session.mission, name },
        params: { ...session.params, name },
      },
      true,
    );
  }

  updateRectangularParams(changes: RectangularSurveyParams): boolean {
    const session = this.session();
    if (!isRectangularSession(session)) return false;
    const params = { ...session.params, ...changes };
    if (!MissionService.isValidRectangularParams(params)) return false;
    if (haveSameSurveyParams(session.params, params)) return true;

    const next = createSurveySession(this.missionService, session, params);
    if (!next) return false;
    this.commitSession(next, true);
    return true;
  }

  updatePolygonSettings(changes: SurveySettings): boolean {
    const session = this.session();
    if (session?.params.type !== "polygon") return false;
    if (haveSameSurveySettings(session.params, changes)) return true;

    const params = { ...session.params, ...changes };
    const next = createPolygonSurveySession(
      this.missionService,
      session,
      params,
    );
    if (!next) return false;
    this.commitSession(next, true);
    return true;
  }

  updatePolygonVertex(index: number, position: Coordinate): boolean {
    const session = this.session();
    if (session?.params.type !== "polygon") return false;

    const vertices = movePolygonVertex(
      session.params.vertices,
      index,
      position,
    );
    if (!vertices) return false;
    const next = createPolygonSurveySession(this.missionService, session, {
      ...session.params,
      vertices,
    });
    if (!next) return false;

    this.commitSession(next, true);
    return true;
  }

  canDeleteItem(seq: number): boolean {
    return this.canReorderItem(seq);
  }

  deleteItem(seq: number): void {
    this.lastFieldEditAt = undefined;
    const session = this.session();
    if (!session || !this.canDeleteItem(seq)) return;
    const items = session.mission.items.slice();
    items.splice(seq, 1);
    const manualItemSeqs = session.manualItemSeqs.flatMap((manualSeq) => {
      const next = sequenceAfterRemoval(manualSeq, seq);
      return next === undefined ? [] : [next];
    });
    this.commitSession({
      ...session,
      mission: {
        ...session.mission,
        items: resequenceItems(items),
      },
      selectedItemSeq: sequenceAfterRemoval(session.selectedItemSeq, seq),
      manualItemSeqs,
    });
  }

  updateItemParams(
    seq: number,
    changes: Partial<MissionCommandParams>,
  ): boolean {
    const session = this.session();
    const item = this.findItem(seq);
    if (!session || !item) return false;
    const updated = this.missionService.updateMissionItem(item, changes, {
      nextCaptureSequence: () => this.nextCaptureSequence(),
    });
    if (!updated || !supportsSpeedType(updated)) return false;
    if (updated === item) return true;

    const items = session.mission.items.slice();
    items[seq] = updated;
    this.commitSession(
      {
        ...session,
        mission: { ...session.mission, items },
        params: updateTakeoffPosition(session, item, updated.params),
        surveyArea: updateWaypointSurveyArea(session, item, updated.params),
      },
      true,
    );
    return true;
  }

  addWaypoint(position: Coordinate): void {
    this.addItem(MissionCommandID.WAYPOINT, position);
  }

  addItem(commandID: MissionCommandID, position?: Coordinate): void {
    if (!canPlaceItem(commandID, position)) return;
    this.lastFieldEditAt = undefined;
    const session = this.session();
    if (!session || !this.canInsertItem()) return;
    const seq = insertionSequence(session);
    const item = this.buildNewItem(commandID, seq, position);
    if (!item) return;
    const items = session.mission.items.slice();
    items.splice(seq, 0, item);
    this.commitSession({
      ...session,
      mission: {
        ...session.mission,
        items: resequenceItems(items),
      },
      selectedItemSeq: seq,
      manualItemSeqs: [
        ...session.manualItemSeqs.map((manualSeq) =>
          manualSeq >= seq ? manualSeq + 1 : manualSeq,
        ),
        seq,
      ],
    });
  }

  canReorderTo(seq: number): boolean {
    const items = this.mission()?.items;
    if (!items || !Number.isInteger(seq)) return false;
    return seq > 0 && seq < items.length - 1;
  }

  canReorderItem(seq: number): boolean {
    const items = this.mission()?.items;
    return !!items && canEditItem(items, seq);
  }

  reorderItems(from: number, to: number): void {
    this.lastFieldEditAt = undefined;
    const session = this.session();
    if (!session || from === to) return;
    if (!this.canReorderItem(from) || !this.canReorderTo(to)) return;

    const items = session.mission.items.slice();
    const [moved] = items.splice(from, 1);
    items.splice(to, 0, moved);
    this.commitSession({
      ...session,
      mission: {
        ...session.mission,
        items: resequenceItems(items),
      },
      manualItemSeqs: calculateNewCommandPositionAfterDrag({
        seqs: session.manualItemSeqs,
        from,
        to,
      }),
      selectedItemSeq: calculateSelectedPointAfterDrag({
        seq: session.selectedItemSeq,
        from,
        to,
      }),
    });
  }

  private findItem(seq: number | undefined): MissionItem | undefined {
    if (seq === undefined || !Number.isInteger(seq)) return undefined;
    const item = this.mission()?.items[seq];
    if (item?.seq === seq) return item;
    return undefined;
  }

  private missionValidationError(
    mission: Mission | undefined,
  ): string | undefined {
    if (!mission || !this.missionService.isValidMission(mission))
      return "debe contener items válidos, empezar con despegue y terminar con RTL.";
    if (!mission.items.every((item) => supportsSpeedType(item)))
      return "solo se admite velocidad respecto al suelo.";
    return undefined;
  }

  private canInsertItem(): boolean {
    const items = this.mission()?.items;
    if (!items || items.length > MISSION_SEQUENCE_MAX) return false;
    if (items[0]?.commandID !== MissionCommandID.TAKEOFF) return false;
    return items.at(-1)?.commandID === MissionCommandID.RTL;
  }

  private buildNewItem(
    commandID: MissionCommandID,
    seq: number,
    position: Coordinate | undefined,
  ): MissionItem | undefined {
    const firstItem = this.mission()?.items[0];
    if (!firstItem) return undefined;
    return this.missionService.createMissionItem({
      seq,
      commandID,
      systemID: firstItem.systemID,
      componentID: firstItem.componentID,
      params: this.initialItemParams(commandID, position),
    });
  }

  private initialItemParams(
    commandID: MissionCommandID,
    position: Coordinate | undefined,
  ): Partial<MissionCommandParams> {
    const params: Partial<MissionCommandParams> = {};

    if (position) {
      params[PositionCommandParam.LATITUDE] = position.latitude;
      params[PositionCommandParam.LONGITUDE] = position.longitude;
      params[PositionCommandParam.ALTITUDE] = this.defaultAltitude();
    }

    if (commandID === MissionCommandID.CHANGE_SPEED) {
      const survey = this.params();
      if (survey?.type === "rectangular" || survey?.type === "polygon")
        params[ChangeSpeedCommandParam.SPEED] = survey.speed;
    }

    if (commandID === MissionCommandID.IMAGE_START_CAPTURE)
      params[ImageCaptureCommandParam.SEQUENCE] = this.nextCaptureSequence();
    return params;
  }

  private defaultAltitude(): number {
    const params = this.params();
    if (params?.type === "rectangular" || params?.type === "polygon")
      return params.altitude;
    const items = this.mission()?.items ?? [];
    for (let index = items.length - 1; index >= 0; index--) {
      const item = items[index];
      if (MISSION_COMMAND_PLACEMENT[item.commandID] === "list") continue;
      if (item.commandID === MissionCommandID.RTL) continue;
      return item.params[PositionCommandParam.ALTITUDE];
    }
    return 0;
  }

  private nextCaptureSequence(): number {
    let highest = PHOTO_CAPTURE_UNUSED_SEQUENCE;
    for (const item of this.mission()?.items ?? []) {
      if (item.commandID !== MissionCommandID.IMAGE_START_CAPTURE) continue;
      highest = Math.max(
        highest,
        item.params[ImageCaptureCommandParam.SEQUENCE],
      );
    }
    return highest + PHOTO_CAPTURE_FIRST_SEQUENCE;
  }

  private commitSession(next: EditingSession, groupFieldEdit = false): void {
    const previous = this.session();
    if (!previous || previous === next) return;
    this.recordMissionChange(previous, groupFieldEdit);
    this.session.set(next);
  }

  private recordMissionChange(
    previous: EditingSession,
    groupFieldEdit: boolean,
  ): void {
    const now = Date.now();
    if (!this.canExtendFieldEdit(groupFieldEdit, now))
      this.history.update((history) => [...history, previous]);
    this.lastFieldEditAt =
      groupFieldEdit && this.fieldEditActive ? now : undefined;
  }

  private canExtendFieldEdit(groupFieldEdit: boolean, now: number): boolean {
    if (!groupFieldEdit || !this.fieldEditActive) return false;
    if (this.lastFieldEditAt === undefined) return false;
    const elapsed = now - this.lastFieldEditAt;
    return elapsed >= 0 && elapsed < HISTORY_GROUP_DELAY_MS;
  }
}
