import { Injectable, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class ToastService {
  readonly message = signal<string | undefined>(undefined);

  private hideTimer: ReturnType<typeof setTimeout> | undefined;

  show(message: string, durationMs = 4000): void {
    clearTimeout(this.hideTimer);
    this.message.set(coerceToastMessage(message));
    this.hideTimer = setTimeout(() => this.message.set(undefined), durationMs);
  }
}

function coerceToastMessage(message: string): string {
  return message.includes("[object Object]")
    ? "Ha ocurrido un error inesperado."
    : message;
}
