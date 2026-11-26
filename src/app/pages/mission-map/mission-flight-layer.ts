import {
  MercatorCoordinate,
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
} from "maplibre-gl";

import type { GeoCoordinate } from "../../services/coordinates";

const ROUTE_COLOR = new Float32Array([0, 0.69, 0, 1]);
const ROUTE_WIDTH_CSS_PX = 8;
const VERTEX_FLOATS = 8;

type GLContext = WebGLRenderingContext | WebGL2RenderingContext;

interface ShaderSources {
  vertex: string;
  fragment: string;
}

interface ProgramLocations {
  start: number;
  end: number;
  endpoint: number;
  side: number;
  matrix: WebGLUniformLocation;
  color: WebGLUniformLocation;
  viewport: WebGLUniformLocation;
  halfWidth: WebGLUniformLocation;
}

function isWebGL2(gl: GLContext): boolean {
  return (
    typeof WebGL2RenderingContext !== "undefined" &&
    gl instanceof WebGL2RenderingContext
  );
}

function shaderSources(gl: GLContext): ShaderSources {
  const vertexBody = `
    uniform mat4 u_matrix;
    uniform vec2 u_viewport;
    uniform float u_half_width;
    void main() {
      vec4 startClip = u_matrix * vec4(a_start, 1.0);
      vec4 endClip = u_matrix * vec4(a_end, 1.0);
      vec2 delta = (endClip.xy / endClip.w - startClip.xy / startClip.w) * u_viewport;
      vec2 normal = vec2(-delta.y, delta.x) / max(length(delta), 0.000001);
      vec4 position = mix(startClip, endClip, a_endpoint);
      position.xy += normal * a_side * u_half_width * 2.0 / u_viewport * position.w;
      gl_Position = position;
    }`;

  if (isWebGL2(gl)) {
    return {
      vertex: `#version 300 es
        in vec3 a_start;
        in vec3 a_end;
        in float a_endpoint;
        in float a_side;
        ${vertexBody}`,
      fragment: `#version 300 es
        precision mediump float;
        uniform vec4 u_color;
        out vec4 fragColor;
        void main() {
          fragColor = u_color;
        }`,
    };
  }

  return {
    vertex: `attribute vec3 a_start;
      attribute vec3 a_end;
      attribute float a_endpoint;
      attribute float a_side;
      ${vertexBody}`,
    fragment: `precision mediump float;
      uniform vec4 u_color;
      void main() {
        gl_FragColor = u_color;
      }`,
  };
}

function compileShader(
  gl: GLContext,
  type: number,
  source: string,
): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Could not create mission flight shader.");

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

  const error = gl.getShaderInfoLog(shader);
  gl.deleteShader(shader);
  throw new Error(error ?? "Could not compile mission flight shader.");
}

function linkProgram(
  gl: GLContext,
  vertexShader: WebGLShader,
  fragmentShader: WebGLShader,
): WebGLProgram {
  const program = gl.createProgram();
  if (!program) throw new Error("Could not create mission flight program.");

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;

  const error = gl.getProgramInfoLog(program);
  gl.deleteProgram(program);
  throw new Error(error ?? "Could not link mission flight program.");
}

function createProgram(gl: GLContext): WebGLProgram {
  const sources = shaderSources(gl);
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, sources.vertex);
  const fragmentShader = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    sources.fragment,
  );

  try {
    return linkProgram(gl, vertexShader, fragmentShader);
  } finally {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
  }
}

function programLocations(
  gl: GLContext,
  program: WebGLProgram,
): ProgramLocations {
  const start = gl.getAttribLocation(program, "a_start");
  const end = gl.getAttribLocation(program, "a_end");
  const endpoint = gl.getAttribLocation(program, "a_endpoint");
  const side = gl.getAttribLocation(program, "a_side");
  const matrix = gl.getUniformLocation(program, "u_matrix");
  const color = gl.getUniformLocation(program, "u_color");
  const viewport = gl.getUniformLocation(program, "u_viewport");
  const halfWidth = gl.getUniformLocation(program, "u_half_width");
  if (
    start < 0 ||
    end < 0 ||
    endpoint < 0 ||
    side < 0 ||
    !matrix ||
    !color ||
    !viewport ||
    !halfWidth
  ) {
    throw new Error("Mission flight shader is missing a required input.");
  }
  return { start, end, endpoint, side, matrix, color, viewport, halfWidth };
}

function routeRibbon(positions: Float32Array): Float32Array<ArrayBuffer> {
  const vertices: number[] = [];
  const corners: [number, number][] = [
    [0, -1],
    [0, 1],
    [1, -1],
    [1, -1],
    [0, 1],
    [1, 1],
  ];

  for (let index = 0; index < positions.length - 3; index += 3) {
    const start = positions.subarray(index, index + 3);
    const end = positions.subarray(index + 3, index + 6);
    for (const [endpoint, side] of corners) {
      vertices.push(...start, ...end, endpoint, side);
    }
  }

  return new Float32Array(vertices);
}

function bindRibbonAttributes(
  gl: GLContext,
  locations: ProgramLocations,
): void {
  const stride = VERTEX_FLOATS * Float32Array.BYTES_PER_ELEMENT;
  const attributes = [
    [locations.start, 3, 0],
    [locations.end, 3, 3],
    [locations.endpoint, 1, 6],
    [locations.side, 1, 7],
  ];

  for (const [location, size, offset] of attributes) {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(
      location,
      size,
      gl.FLOAT,
      false,
      stride,
      offset * Float32Array.BYTES_PER_ELEMENT,
    );
  }
}

function isValidFlightCoordinate(point: GeoCoordinate): boolean {
  return (
    Number.isFinite(point.latitude) &&
    Number.isFinite(point.longitude) &&
    Number.isFinite(point.altitude)
  );
}

function projectFlightPoint(
  point: GeoCoordinate,
  metersToMercator: number,
): number[] {
  const coordinate = MercatorCoordinate.fromLngLat([
    point.longitude,
    point.latitude,
  ]);
  return [coordinate.x, coordinate.y, point.altitude * metersToMercator];
}

function projectFlightPath(
  path: readonly GeoCoordinate[],
  home: GeoCoordinate | undefined,
): Float32Array<ArrayBuffer> {
  if (!home || path.length === 0 || !path.every(isValidFlightCoordinate)) {
    return new Float32Array();
  }

  const homeCoordinate = MercatorCoordinate.fromLngLat([
    home.longitude,
    home.latitude,
  ]);
  const metersToMercator = homeCoordinate.meterInMercatorCoordinateUnits();
  const routePositions = path.flatMap((point) =>
    projectFlightPoint(point, metersToMercator),
  );

  return new Float32Array([
    homeCoordinate.x,
    homeCoordinate.y,
    homeCoordinate.z,
    ...routePositions,
  ]);
}

export class MissionFlightLayer implements CustomLayerInterface {
  readonly id = "mission-flight-route";
  readonly type = "custom" as const;
  readonly renderingMode = "3d" as const;

  private map?: MapLibreMap;
  private gl?: GLContext;
  private program?: WebGLProgram;
  private locations?: ProgramLocations;
  private positionBuffer?: WebGLBuffer;
  private ribbon = new Float32Array();
  private visible = false;

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.map?.triggerRepaint();
  }

  setPath(
    path: readonly GeoCoordinate[],
    home: GeoCoordinate | undefined,
  ): void {
    this.ribbon = routeRibbon(projectFlightPath(path, home));
    this.uploadPositions();
    this.map?.triggerRepaint();
  }

  onAdd(map: MapLibreMap, gl: GLContext): void {
    this.map = map;
    this.gl = gl;
    this.program = createProgram(gl);
    this.locations = programLocations(gl, this.program);
    this.positionBuffer = gl.createBuffer() ?? undefined;
    if (!this.positionBuffer) {
      throw new Error("Could not create mission flight buffer.");
    }
    this.uploadPositions();
  }

  render(gl: GLContext, input: CustomRenderMethodInput): void {
    const { program, locations, positionBuffer, ribbon } = this;
    if (!this.visible || !program || !locations || !positionBuffer) return;
    if (ribbon.length === 0) return;

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    bindRibbonAttributes(gl, locations);
    gl.uniformMatrix4fv(
      locations.matrix,
      false,
      input.defaultProjectionData.mainMatrix,
    );
    gl.uniform4fv(locations.color, ROUTE_COLOR);
    gl.uniform2f(
      locations.viewport,
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
    );
    const canvasWidth =
      this.map?.getCanvas().clientWidth ?? gl.drawingBufferWidth;
    const pixelRatio = gl.drawingBufferWidth / Math.max(canvasWidth, 1);
    gl.uniform1f(locations.halfWidth, (ROUTE_WIDTH_CSS_PX * pixelRatio) / 2);
    gl.drawArrays(gl.TRIANGLES, 0, ribbon.length / VERTEX_FLOATS);
  }

  onRemove(_map: MapLibreMap, gl: GLContext): void {
    if (this.positionBuffer) gl.deleteBuffer(this.positionBuffer);
    if (this.program) gl.deleteProgram(this.program);
    this.positionBuffer = undefined;
    this.program = undefined;
    this.locations = undefined;
    this.gl = undefined;
    this.map = undefined;
  }

  private uploadPositions(): void {
    if (!this.gl || !this.positionBuffer) return;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.positionBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.ribbon, this.gl.DYNAMIC_DRAW);
  }
}
