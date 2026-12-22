# Helios Mission Planner

Aplicación web para crear, editar, visualizar y exportar misiones de vuelo
para drones. Está desarrollada con Angular, TypeScript y MapLibre GL.

[Probar la demo](https://uxopousa.github.io/Helios/)

## Funcionalidades

- Crear misiones en blanco, rectangulares y poligonales.
- Definir el despegue, el área de trabajo y los parámetros de vuelo.
- Generar y visualizar las pasadas de survey.
- Editar waypoints, vértices y acciones desde el editor.
- Importar misiones desde archivos `.plan` y `.waypoints` con comandos compatibles.
- Exportar misiones en formatos `.plan` y `.waypoints`.
- Consultar el recorrido en el mapa y activar su vista esquemática 3D.

## Ejecutar con Docker

Instala Docker Desktop en Windows o Docker Engine en Linux. Desde una
terminal abierta en la carpeta del proyecto, construye la imagen:

```shell
docker build --file release/oci/Containerfile --tag helios-mission-planner .
```

Inicia la aplicación:

```shell
docker run --rm --publish 8080:8080 helios-mission-planner
```

Abre [http://localhost:8080](http://localhost:8080) en el navegador. Para
detenerla, pulsa `Ctrl+C` en la terminal.

Docker compila la aplicación durante la construcción de la imagen. No hace
falta instalar Node.js, npm ni mise en el equipo. La primera construcción
necesita conexión a Internet para descargar las imágenes base y las
dependencias de npm.

## Desarrollo

Para trabajar en el código fuente se usa Node.js, fijado mediante mise:

```shell
mise install
mise run dependencies
mise run dev
```

## Demo en GitHub Pages

El workflow `.github/workflows/pages.yml` compila y publica la aplicación al
subir cambios a `main`. En GitHub Pages está configurado el origen **GitHub
Actions**. La demo está disponible en
`https://uxopousa.github.io/Helios/`.

La compilación ajusta automáticamente la ruta base al nombre del repositorio.
Las rutas internas usan `#` para que también funcionen al recargar la página en
GitHub Pages. Al entrar sin una misión activa se abre el diálogo de nueva
misión.

La demo no necesita servidor de aplicaciones. Las misiones solo se conservan
durante la sesión del navegador; exporta el archivo para guardar el trabajo.

Comprobaciones disponibles:

| Tarea | Descripción |
| --- | --- |
| `mise run lint` | Comprueba TypeScript, plantillas y estilos. |
| `mise run test` | Ejecuta las pruebas unitarias. |
| `mise run coverage` | Genera los informes de cobertura. |
| `mise run build` | Compila la aplicación para producción. |

## Configuración

La configuración de ejecución se encuentra en
`src/assets/config/static.json`. Actualmente es un objeto vacío. El archivo
puede faltar; si existe, debe contener `{}`. Se carga antes de iniciar la
aplicación y se resuelve usando la ruta base del documento.

## Alcance actual

La misión activa se conserva solo mientras la aplicación permanece abierta en
la misma sesión del navegador. La lista muestra esa misión; no hay guardado
permanente. Para conservar el trabajo, exporta el archivo antes de cerrar la
página. La importación abre la misión como misión libre: conserva sus comandos,
pero no recupera el contorno ni los ajustes originales del survey.

Los archivos `.plan` usan valores provisionales para el tipo de vehículo y la
altitud absoluta del despegue. Comprueba estos datos en QGroundControl antes de
emplear el archivo en un vehículo. El mapa satelital requiere conexión a
Internet para descargar las teselas y un navegador con WebGL2.

## Estructura principal

- `src/app/pages/`: pantallas de listado, creación y edición de misiones.
- `src/app/services/`: geometría, estado de la misión y exportación.
- `src/app/core/`: componentes reutilizables de la interfaz.
- `src/assets/`: iconos, imágenes y configuración estática.

## Proyecto académico

Desarrollado como proyecto para el ciclo formativo de Desarrollo de
Aplicaciones Web.
