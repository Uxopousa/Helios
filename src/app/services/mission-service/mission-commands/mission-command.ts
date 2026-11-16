import {
  inRange,
  isIntegerInRange,
} from "../../../core/validation/code-validation";
import {
  COORDINATE_INPUT_STEP,
  DEFAULT_SYSTEM_ID,
  DEFAULT_COMPONENT_ID,
  MAVLINK_ID_MIN,
  MAVLINK_ID_MAX,
  MISSION_COMMAND_PARAM_COUNT,
  MISSION_SEQUENCE_START,
  MissionCommandID,
  PositionCommandParam,
  MissionCommandParams,
  MissionItem,
  MissionItemForm,
  MissionItemFormField,
} from "../mission-models";

const DEFAULT_PARAM_VALUE = 0;
const PARAMETER_NAMES: (keyof MissionCommandParams)[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
];

export interface IMissionCommand extends MissionItem {
  buildFromParams(params: MissionCommandParams): this;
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
    "1": DEFAULT_PARAM_VALUE,
    "2": DEFAULT_PARAM_VALUE,
    "3": DEFAULT_PARAM_VALUE,
    "4": DEFAULT_PARAM_VALUE,
    "5": DEFAULT_PARAM_VALUE,
    "6": DEFAULT_PARAM_VALUE,
    "7": DEFAULT_PARAM_VALUE,
  };

  abstract readonly commandID: MissionCommandID;

  protected static isValidMavlinkID(value: number): boolean {
    return isIntegerInRange(value, MAVLINK_ID_MIN, MAVLINK_ID_MAX);
  }

  buildFromParams(params: MissionCommandParams): this {
    this.params = { ...params };
    return this;
  }

  protected formField(
    parameter: keyof MissionCommandParams,
    label: string,
    metadata: Omit<MissionItemFormField, "parameter" | "label" | "value"> = {},
  ): MissionItemFormField {
    return { parameter, label, value: this.params[parameter], ...metadata };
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
    return this.formField("4", "Orientación", {
      unit: "°",
      step: "any",
      allowUnset: true,
    });
  }

  protected hasNumericParams(): boolean {
    return (
      !!this.params &&
      typeof this.params === "object" &&
      !Array.isArray(this.params) &&
      Object.keys(this.params).length === MISSION_COMMAND_PARAM_COUNT &&
      PARAMETER_NAMES.every(
        (name) =>
          Object.hasOwn(this.params, name) &&
          typeof this.params[name] === "number",
      )
    );
  }

  protected hasExplicitPosition(): boolean {
    const MAX_ABSOLUTE_LATITUDE_DEGREES = 90;
    const MAX_ABSOLUTE_LONGITUDE_DEGREES = 180;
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
