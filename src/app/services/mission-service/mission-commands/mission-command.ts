import {
  inRange,
  isIntegerInRange,
} from "../../../core/validation/code-validation";
import {
  COORDINATE_INPUT_STEP,
  DEFAULT_COMPONENT_ID,
  DEFAULT_SYSTEM_ID,
  MAVLINK_ID_MAX,
  MAVLINK_ID_MIN,
  MISSION_COMMAND_PARAM_COUNT,
  MISSION_COMMAND_PARAM_INDICES,
  MISSION_SEQUENCE_START,
  MissionCommandEditContext,
  MissionCommandID,
  MissionCommandParamIndex,
  MissionCommandParams,
  MissionItem,
  MissionSurveyChanges,
  PositionCommandParam,
  YawCommandParam,
} from "../mission-models";

import {
  MissionItemForm,
  MissionItemFormField,
} from "./mission-command-form.models";

const DEFAULT_PARAM_VALUE = 0;
const MAX_ABSOLUTE_LATITUDE_DEGREES = 90;
const MAX_ABSOLUTE_LONGITUDE_DEGREES = 180;

export interface IMissionCommand extends MissionItem {
  buildFromParams(params: MissionCommandParams): this;
  applyChanges(
    changes: Partial<MissionCommandParams>,
    context?: MissionCommandEditContext,
  ): this;
  applySurveyChanges(changes: MissionSurveyChanges): this;
  toMissionItem(): MissionItem;
  validateCurrentParams(): boolean;
  getFormValues(): MissionItemForm;
  getIcon(): string;
  getDescription(): string;
}

export abstract class MissionCommand implements IMissionCommand {
  seq = MISSION_SEQUENCE_START;
  systemID = DEFAULT_SYSTEM_ID;
  componentID = DEFAULT_COMPONENT_ID;
  params: MissionCommandParams = {
    1: DEFAULT_PARAM_VALUE,
    2: DEFAULT_PARAM_VALUE,
    3: DEFAULT_PARAM_VALUE,
    4: DEFAULT_PARAM_VALUE,
    5: DEFAULT_PARAM_VALUE,
    6: DEFAULT_PARAM_VALUE,
    7: DEFAULT_PARAM_VALUE,
  };

  abstract readonly commandID: MissionCommandID;

  buildFromParams(params: MissionCommandParams): this {
    this.params = { ...params };
    return this;
  }

  applyChanges(
    changes: Partial<MissionCommandParams>,
    _context?: MissionCommandEditContext,
  ): this {
    this.params = { ...this.params, ...changes };
    return this;
  }

  applySurveyChanges(_changes: MissionSurveyChanges): this {
    return this;
  }

  toMissionItem(): MissionItem {
    return {
      seq: this.seq,
      commandID: this.commandID,
      systemID: this.systemID,
      componentID: this.componentID,
      params: { ...this.params },
    };
  }

  protected formField(
    parameter: keyof MissionCommandParams,
    label: string,
    metadata: Omit<MissionItemFormField, "parameter" | "label" | "value"> = {},
  ): MissionItemFormField {
    return { parameter, label, value: this.params[parameter], ...metadata };
  }

  protected cameraIdField(
    parameter: MissionCommandParamIndex,
  ): MissionItemFormField {
    return this.deviceIdField(parameter, "ID de cámara", "Todas las cámaras");
  }

  protected deviceIdField(
    parameter: MissionCommandParamIndex,
    label: string,
    allDevicesLabel: string,
  ): MissionItemFormField {
    return this.formField(parameter, label, {
      min: 1,
      max: MAVLINK_ID_MAX,
      integer: true,
      step: 1,
      specialOptions: [{ value: MAVLINK_ID_MIN, label: allDevicesLabel }],
      customLabel: "Especificar ID",
    });
  }

  protected streamIdField(
    parameter: MissionCommandParamIndex,
  ): MissionItemFormField {
    return this.formField(parameter, "ID del flujo de vídeo", {
      min: 1,
      integer: true,
      step: 1,
      specialOptions: [{ value: 0, label: "Todos los flujos" }],
      customLabel: "Especificar ID",
    });
  }

  protected positionFields(): MissionItemFormField[] {
    return [
      this.formField(PositionCommandParam.LATITUDE, "Latitud", {
        unit: "°",
        min: -90,
        max: 90,
        step: COORDINATE_INPUT_STEP,
      }),
      this.formField(PositionCommandParam.LONGITUDE, "Longitud", {
        unit: "°",
        min: -180,
        max: 180,
        step: COORDINATE_INPUT_STEP,
      }),
      this.formField(PositionCommandParam.ALTITUDE, "Altitud", {
        unit: "m",
        step: "any",
      }),
    ];
  }

  protected yawField(): MissionItemFormField {
    return this.formField(YawCommandParam.YAW, "Orientación", {
      unit: "°",
      step: "any",
      allowUnset: true,
    });
  }

  protected hasValidMavlinkID(parameter: MissionCommandParamIndex): boolean {
    return isIntegerInRange(
      this.params[parameter],
      MAVLINK_ID_MIN,
      MAVLINK_ID_MAX,
    );
  }

  protected hasNumericParams(): boolean {
    if (
      !this.params ||
      typeof this.params !== "object" ||
      Array.isArray(this.params)
    )
      return false;
    if (Object.keys(this.params).length !== MISSION_COMMAND_PARAM_COUNT)
      return false;
    return MISSION_COMMAND_PARAM_INDICES.every(
      (parameter) =>
        Object.hasOwn(this.params, parameter) &&
        typeof this.params[parameter] === "number",
    );
  }

  protected hasExplicitPosition(): boolean {
    const {
      [PositionCommandParam.LATITUDE]: latitude,
      [PositionCommandParam.LONGITUDE]: longitude,
      [PositionCommandParam.ALTITUDE]: altitude,
    } = this.params;
    return (
      inRange(
        latitude,
        -MAX_ABSOLUTE_LATITUDE_DEGREES,
        MAX_ABSOLUTE_LATITUDE_DEGREES,
      ) &&
      inRange(
        longitude,
        -MAX_ABSOLUTE_LONGITUDE_DEGREES,
        MAX_ABSOLUTE_LONGITUDE_DEGREES,
      ) &&
      Number.isFinite(altitude)
    );
  }

  abstract getIcon(): string;
  abstract getDescription(): string;
  abstract getFormValues(): MissionItemForm;
  abstract validateCurrentParams(): boolean;
}
