# Migration to Helios Web

## 1. Purpose

`mission-planner` is currently developed as an independent Angular application. Its reusable UI foundation is being prepared for future integration into the main `web` application.

The current objective is to migrate and consolidate reusable styles, components, and UI utilities. Completing the final application screens is not required for this phase.

This document records the migration principles, compatibility considerations, and integration procedure to minimize rework when both applications are integrated.

## 2. Migration principles

- Prefer standalone Angular components with clearly defined public APIs.
- Keep reusable components independent of application-specific routing, configuration, and business logic.
- Minimize dependencies on application-specific services, translation infrastructure, and global providers.
- Preserve existing component selectors and public interfaces unless a change is necessary and documented.
- Avoid copying the entire application configuration from `mission-planner` into `web`.
- Review existing changes in both applications before copying, replacing, or synchronizing files.
- Validate each coherent group of changes with the available build and test commands.
- Treat compatibility with `web` as something to verify, not as something guaranteed by successful compilation in `mission-planner`.

## 3. Current UI foundation

The following areas have been migrated or introduced in `mission-planner`. Verify the repository tree before integration, as this inventory may evolve.

| Area                                     | Location                      |
| ---------------------------------------- | ----------------------------- |
| Foundation styles and design tokens      | `src/helios-foundation.css`   |
| Component styles and feedback animations | `src/helios-components.css`   |
| Mission map                              | `src/app/shared/mission-map/` |
| Loading state                            | `src/app/shared/loading/`     |
| Data error state                         | `src/app/shared/data-error/`  |
| Statistics card                          | `src/app/shared/stat-card/`   |
| Tabs                                     | `src/app/shared/tabs/`        |
| Reusable table                           | `src/app/shared/table/`       |
| Toast notification service and host      | `src/app/shared/toast/`       |
| Success and error animations             | `src/app/shared/feedback/`    |
| Drone illustration                       | `src/assets/images/drone.svg` |

### Component migration considerations

- **Mission map:** verify MapLibre compatibility, map styles, asset loading, and any required configuration.
- **Loading and data error states:** keep presentation reusable and avoid unnecessary dependencies on translation services.
- **Statistics card and tabs:** verify public inputs, outputs, and styling in the destination application.
- **Table:** verify column definitions, sorting, pagination, filtering, row selection or click handling, and date formatting.
- **Toast notifications:** check whether `web` already provides a notification service or host before integrating the migrated implementation.
- **Feedback animations:** ensure that the corresponding global keyframes and CSS classes are available in the destination application.

## 4. Styles and design tokens

The current application loads its global styles in the following order:

1. `src/helios-foundation.css`
2. `src/helios-components.css`
3. `src/styles.scss`

The project also uses Tailwind CSS v4 and MapLibre.

Before integrating styles into `web`:

1. Compare the existing design tokens, CSS variables, and theme conventions.
2. Check Tailwind CSS versions and configuration requirements.
3. Identify styles that already exist in `web` to avoid duplicate or conflicting definitions.
4. Verify light and dark theme behavior.
5. Confirm that component classes and animation keyframes are available wherever the components are rendered.
6. Preserve the destination application's existing global styles and load order.

Do not replace the destination application's stylesheets wholesale. Integrate the required tokens and component styles while preserving existing behavior.

## 5. Services and application configuration

### Toast notifications

The current `ToastService` is provided at the root injector, and `ToastHostComponent` is mounted in the root application template.

During integration:

- Check whether `web` already has a toast or notification service.
- Avoid registering or rendering duplicate notification hosts.
- Decide whether to reuse the existing `web` service or adopt the migrated implementation.
- Preserve existing notification behavior and message handling.
- Mount the notification host only once at the appropriate application level.

### Runtime configuration and dependency injection

`mission-planner` has its own application configuration, injection tokens, and root component.

During integration:

- Do not assume that `APP_CONFIG`, application metadata tokens, or other providers can be copied directly into `web`.
- Identify which dependencies belong to the application and which can be shared.
- Adapt reusable components to the configuration and providers available in the destination application.
- Avoid coupling shared components to the root component of either application.

## 6. Dependencies and compatibility

Before integration, compare the dependencies declared in both projects, especially:

- Angular packages and supported APIs.
- TypeScript and build tooling.
- Tailwind CSS and its PostCSS integration.
- MapLibre GL JS.
- Angular Material, if used by the migrated components.
- Any additional libraries imported by shared components.

Use the existing dependency versions in `web` as the starting point for compatibility analysis. Upgrade or change versions only when required and after evaluating the impact.

Do not copy `package.json`, lockfiles, or the entire Angular workspace configuration from one application to the other. Merge individual dependencies and configuration changes deliberately.

## 7. Recommended integration procedure

### Step 1: Inspect both applications

- Confirm the current branches and working-tree status.
- Review existing changes before modifying either repository.
- Compare Angular versions, build configuration, global styles, and installed dependencies.
- Identify existing components and services in `web` that overlap with the migrated foundation.

### Step 2: Integrate the style foundation

- Compare design tokens and global CSS rules.
- Merge the required styles into the destination application's styling architecture.
- Check Tailwind configuration and CSS processing.
- Validate theme behavior and animation definitions.

### Step 3: Integrate reusable components

- Introduce components in small, coherent groups.
- Preserve public APIs where practical.
- Update imports and dependencies to match the destination project.
- Resolve duplicated functionality before adding another implementation.
- Confirm that components do not rely on missing application-specific providers.

### Step 4: Integrate services and application-level elements

- Reconcile toast and notification services.
- Register providers only where necessary.
- Mount shared hosts only once.
- Integrate routing and application configuration separately from the reusable UI foundation.

### Step 5: Validate

- Run `git diff --check`.
- Build the destination application using its documented build command.
- Run the relevant tests and lint checks.
- Check browser console output and runtime behavior.
- Verify that existing `web` functionality remains intact.
- Test the migrated components in their intended context.

A successful build in `mission-planner` alone does not establish compatibility with `web`.

### Step 6: Document the result

Record:

- Which components and styles were integrated.
- Any changes to public APIs or selectors.
- Dependency or configuration differences.
- Functionality that remains application-specific.
- Known limitations and follow-up tasks.

## 8. Synchronization and maintenance

Until the applications share a common library, migrated components may exist in both repositories.

When a component changes:

1. Identify the repository in which the change originated.
2. Compare both implementations before synchronizing.
3. Review destination-specific changes.
4. Merge changes deliberately instead of blindly overwriting files.
5. Run the relevant checks after synchronization.

Do not reset, revert, or discard existing changes without first reviewing their purpose and impact.

If the same components and styles need to be maintained across both applications over the long term, consider extracting them into a shared Angular library with explicit versioning and documented dependencies.

## 9. Current status and scope

The current phase focuses on establishing a reusable UI foundation in `mission-planner`.

The intended outcome is a collection of reusable components and styles that can be integrated into `web` with minimal rework.

The final application screens, complete routing integration, and full compatibility validation are outside the scope of the foundation migration unless explicitly included in a later task.

This document describes the intended process. Update it as implementation decisions are made and compatibility is verified.
