export enum MissionCommandID {
  WAYPOINT = 16,
  LOITER_TIME = 19,
  RTL = 20,
  LAND = 21,
  TAKEOFF = 22,
  CHANGE_SPEED = 178,

  GIMBAL_PITCHYAW = 1000,
  IMAGE_START_CAPTURE = 2000,
  IMAGE_STOP_CAPTURE = 2001,
  VIDEO_START_CAPTURE = 2500,
  VIDEO_STOP_CAPTURE = 2501,
}
export type MissionCommandParams = [
  param1: number,
  param2: number,
  param3: number,
  param4: number,
  param5: number,
  param6: number,
  param7: number,
];

export enum SpeedType {
  AIRSPEED = 0,
  GROUNDSPEED = 1,
  CLIMB_SPEED = 2,
  DESCENT_SPEED = 3,
}

export enum PrecisionLandMode {
  DISABLED = 0,
  OPPORTUNISTIC = 1,
  REQUIRED = 2,
}

export enum NavTakeoffFlags {
  NONE = 0,
  HORIZONTAL_POSITION_NOT_REQUIRED = 1,
}

export enum GimbalManagerFlags {
  NONE = 0,
  RETRACT = 1,
  NEUTRAL = 2,
  ROLL_LOCK = 4,
  PITCH_LOCK = 8,
  YAW_LOCK = 16,
  YAW_IN_VEHICLE_FRAME = 32,
  YAW_IN_EARTH_FRAME = 64,
  ACCEPTS_YAW_IN_EARTH_FRAME = 128,
  RC_EXCLUSIVE = 256,
  RC_MIXED = 512,
}

type ReplaceParams<T extends number[], Overrides> = {
  [K in keyof T]: K extends keyof Overrides ? Overrides[K] : T[K];
};

type ParamsWith<
  T extends Partial<Record<"0" | "1" | "2" | "3" | "4" | "5" | "6", number>>,
> = ReplaceParams<MissionCommandParams, T>;

// Numeración MAVLink 1–7; en params se accede mediante índices 0–6.
// Posiciones explícitas en WGS84; altitud relativa a home (criterio del modelo).
// Alcance actual para WAYPOINT, LOITER_TIME, LAND y TAKEOFF:
// params[4–6] deben contener latitud, longitud y altitud finitas.
// No se admiten posiciones sin resolver (NaN ni centinelas como INT32_MAX).
// Es una limitación de la aplicación para planificar posiciones concretas;
// no una restricción general de MAVLink. El NaN de yaw sigue permitido.
type ParamsByCommand = {
  /**
   * MAV_CMD_NAV_WAYPOINT (16).
   * 1: espera (s, >= 0; ignorada en ala fija).
   * 2: radio de aceptación (m, >= 0).
   * 3: radio de paso (m); 0 atraviesa el punto, + horario, - antihorario.
   * 4: yaw (grados); NaN conserva el modo de orientación del vehículo.
   * 5–6: latitud y longitud (grados WGS84).
   * 7: altitud (m sobre home).
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_NAV_WAYPOINT
   */
  [MissionCommandID.WAYPOINT]: MissionCommandParams;
  /**
   * MAV_CMD_NAV_LOITER_TIME (19).
   * 1: permanencia (s, >= 0), contada al alcanzar la posición.
   * 2: exigir rumbo hacia el siguiente punto al salir (0/1).
   * 3: radio (m); + horario, - antihorario; aplicable a ala fija.
   * 4: salida hacia trayectoria central (0), desde el punto de salida (1),
   *    o comportamiento predeterminado (NaN).
   * 5–6: latitud y longitud (grados WGS84).
   * 7: altitud (m sobre home).
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_NAV_LOITER_TIME
   */
  [MissionCommandID.LOITER_TIME]: ParamsWith<{
    "1": 0 | 1;
  }>;
  /**
   * MAV_CMD_NAV_RETURN_TO_LAUNCH (20).
   * 1–7: sin uso; regresa a la posición de lanzamiento.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_NAV_RETURN_TO_LAUNCH
   */
  [MissionCommandID.RTL]: MissionCommandParams;
  /**
   * MAV_CMD_NAV_LAND (21).
   * 1: altitud mínima al abortar (m); 0 usa el valor del sistema.
   * 2: modo de aterrizaje de precisión (PrecisionLandMode).
   * 3: sin uso.
   * 4: yaw (grados); NaN usa el modo de orientación del vehículo.
   * 5–6: latitud y longitud (grados WGS84).
   * 7: altitud del suelo en el destino (m sobre home).
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_NAV_LAND
   */
  [MissionCommandID.LAND]: ParamsWith<{
    "1": PrecisionLandMode;
  }>;
  /**
   * MAV_CMD_NAV_TAKEOFF (22).
   * 1: pitch mínimo con sensor de velocidad aérea, deseado sin él (grados).
   * 2: sin uso.
   * 3: máscara NavTakeoffFlags; 0 sin flags.
   * 4: yaw (grados); NaN usa el modo del vehículo; ignorado sin magnetómetro.
   * 5–6: latitud y longitud (grados WGS84).
   * 7: altitud objetivo (m sobre home).
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_NAV_TAKEOFF
   */
  [MissionCommandID.TAKEOFF]: ParamsWith<{
    // Máscara de bits: permite combinar flags con |. NONE indica ausencia de flags.
    "2": NavTakeoffFlags;
  }>;
  /**
   * MAV_CMD_DO_CHANGE_SPEED (178).
   * 1: tipo de velocidad (SpeedType).
   * 2: velocidad (m/s); -1 sin cambios, -2 restablece el valor del vehículo.
   * 3: acelerador (%); -1 sin cambios, -2 restablece el valor del vehículo.
   * 4–7: sin uso.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_DO_CHANGE_SPEED
   */
  [MissionCommandID.CHANGE_SPEED]: ParamsWith<{
    "0": SpeedType;
  }>;
  /**
   * MAV_CMD_DO_GIMBAL_MANAGER_PITCHYAW (1000).
   * 1–2: pitch y yaw (grados, -180 a 180); NaN sin consigna.
   * 3–4: velocidades de pitch y yaw (grados/s); NaN sin consigna.
   * 5: máscara GimbalManagerFlags; permite combinar flags con |.
   * 6: sin uso.
   * 7: ID del gimbal (0 todos, 1–6 no MAVLink, otros IDs de componente).
   * Las referencias de los ángulos dependen de los flags FOLLOW/LOCK.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_DO_GIMBAL_MANAGER_PITCHYAW
   */
  [MissionCommandID.GIMBAL_PITCHYAW]: ParamsWith<{
    // Máscara de bits: permite combinar flags con |. NONE indica ausencia de flags.
    "4": GimbalManagerFlags;
  }>;
  /**
   * MAV_CMD_IMAGE_START_CAPTURE (2000).
   * 1: cámara (0 todas, 1–6 conectadas al autopiloto, 7–255 componente MAVLink).
   * 2: intervalo entre fotos (s, >= 0; mínimo efectivo según hardware).
   * 3: cantidad entera (0 hasta recibir la orden de parada).
   * 4: secuencia desde 1 si se solicita una sola foto; en otro caso, 0.
   * 5–7: sin uso.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_IMAGE_START_CAPTURE
   */
  [MissionCommandID.IMAGE_START_CAPTURE]: MissionCommandParams;
  /**
   * MAV_CMD_IMAGE_STOP_CAPTURE (2001).
   * 1: cámara (0 todas, 1–6 conectadas al autopiloto, 7–255 componente MAVLink).
   * 2–7: sin uso.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_IMAGE_STOP_CAPTURE
   */
  [MissionCommandID.IMAGE_STOP_CAPTURE]: MissionCommandParams;
  /**
   * MAV_CMD_VIDEO_START_CAPTURE (2500).
   * 1: ID entero del flujo de vídeo (0 todos).
   * 2: frecuencia de CAMERA_CAPTURE_STATUS (Hz, >= 0; 0 sin mensajes).
   * 3: cámara (0 todas, 1–6 conectadas al autopiloto, 7–255 componente MAVLink).
   * 4–7: sin uso.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_VIDEO_START_CAPTURE
   */
  [MissionCommandID.VIDEO_START_CAPTURE]: MissionCommandParams;
  /**
   * MAV_CMD_VIDEO_STOP_CAPTURE (2501).
   * 1: ID entero del flujo de vídeo (0 todos).
   * 2: cámara (0 todas, 1–6 conectadas al autopiloto, 7–255 componente MAVLink).
   * 3–7: sin uso.
   * @see https://mavlink.io/en/messages/common.html#MAV_CMD_VIDEO_STOP_CAPTURE
   */
  [MissionCommandID.VIDEO_STOP_CAPTURE]: MissionCommandParams;
};

export type MissionCommandItem = {
  [K in keyof ParamsByCommand]: {
    commandID: K;
    params: ParamsByCommand[K];
  };
}[keyof ParamsByCommand];

// Marco fijo para los comandos con posición: MAV_FRAME_GLOBAL_RELATIVE_ALT.
// Latitud y longitud: grados WGS84. Altitud: metros sobre la posición home.
// Multiplicar latitud y longitud por 1e7 al serializar MISSION_ITEM_INT.
export const MISSION_POSITION_FRAME = 3 as const;

export type MissionItem = MissionCommandItem & {
  seq: number;
  systemID: 1;
  componentID: 0;
};

export interface Mission {
  name: string;
  items: MissionItem[];
}

// La altitud conserva la referencia de la misión: metros sobre la posición home.
export interface Map3DCoordinate {
  latitude: number;
  longitude: number;
  altitude: number;
}
