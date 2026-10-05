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

  const detail = error instanceof Error ? error.message : String(error);

  const container = document.createElement("main");
  container.style.cssText =
    "display:flex;flex-direction:column;align-items:center;justify-content:center;" +
    "min-height:100vh;padding:2rem;box-sizing:border-box;text-align:center;" +
    "font-family:Roboto,Helvetica,Arial,sans-serif;color:#b00020;";

  const heading = document.createElement("h1");
  heading.textContent = "The application could not start";

  const description = document.createElement("p");
  description.style.color = "#333";
  description.textContent =
    "An error occurred while loading the application. " +
    "Please try again later or contact support if the problem persists.";

  const reason = document.createElement("pre");
  reason.style.cssText =
    "max-width:100%;overflow:auto;padding:1rem;background:#f5f5f5;" +
    "border-radius:4px;color:#333;font-size:0.875rem;";
  reason.textContent = detail;

  container.append(heading, description, reason);
  document.body.replaceChildren(container);
}
