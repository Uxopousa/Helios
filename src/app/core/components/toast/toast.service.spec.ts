import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastService } from "./toast.service";

describe("ToastService", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it("keeps the default message for four seconds", () => {
    const toast = new ToastService();
    toast.show("Aviso normal");
    expect(toast.variant()).toBe("default");
    vi.advanceTimersByTime(3999);
    expect(toast.message()).toBe("Aviso normal");
    vi.advanceTimersByTime(1);
    expect(toast.message()).toBeUndefined();
  });

  it("replaces the pending timer and resets the variant for a normal message", () => {
    const toast = new ToastService();
    toast.show("Resultado", 6000, "success");
    vi.advanceTimersByTime(1000);
    toast.show("Otro aviso", 6000);
    expect(toast.variant()).toBe("default");
    vi.advanceTimersByTime(5999);
    expect(toast.message()).toBe("Otro aviso");
    vi.advanceTimersByTime(1);
    expect(toast.message()).toBeUndefined();
  });

  it("retains a validation result for the requested six seconds", () => {
    const toast = new ToastService();
    toast.show("La misión no es válida.", 6000, "error");
    expect(toast.variant()).toBe("error");
    vi.advanceTimersByTime(5999);
    expect(toast.message()).toBe("La misión no es válida.");
    vi.advanceTimersByTime(1);
    expect(toast.message()).toBeUndefined();
  });
});
