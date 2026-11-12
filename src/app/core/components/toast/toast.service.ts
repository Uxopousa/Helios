import { Injectable, signal } from "@angular/core";

export type ToastVariant = "default" | "success" | "error" | "warning";

const DEFAULT_TOAST_DURATION_MS = 4000;

@Injectable({ providedIn: "root" })
export class ToastService {
  readonly message = signal<string | undefined>(undefined);
  readonly variant = signal<ToastVariant>("default");

  private hideTimer: ReturnType<typeof setTimeout> | undefined;

  show(
    message: string,
    durationMs = DEFAULT_TOAST_DURATION_MS,
    variant: ToastVariant = "default",
  ): void {
    clearTimeout(this.hideTimer);
    this.variant.set(variant);
    this.message.set(coerceToastMessage(message));
    this.hideTimer = setTimeout(() => this.message.set(undefined), durationMs);
  }
}

function coerceToastMessage(message: string): string {
  return message.includes("[object Object]")
    ? "Ha ocurrido un error inesperado."
    : message;
}
