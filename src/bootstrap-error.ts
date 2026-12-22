/**
 * Renders a fatal startup error directly into the DOM. Used when the
 * application cannot bootstrap (e.g. the runtime configuration failed to
 * load), so the failure is visible to users instead of a blank page.
 *
 * Intentionally framework-free and styled inline: Angular and even external
 * stylesheets may be unavailable at this point.
 */
export function displayBootstrapError(error: unknown): void {
  console.error(error);

  const container = document.createElement("main");
  container.style.cssText =
    "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
    "min-height:100vh;padding:2rem;box-sizing:border-box;text-align:center;" +
    "font-family:Roboto,Helvetica,Arial,sans-serif;color:#b00020;";

  const heading = document.createElement("h1");
  heading.textContent = "No se pudo iniciar la aplicación";

  const description = document.createElement("p");
  description.style.color = "#333";
  description.textContent =
    "Recarga la página. Si el problema continúa, revisa la consola del navegador.";

  container.append(heading, description);
  document.body.replaceChildren(container);
}
