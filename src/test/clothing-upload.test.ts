import { afterEach, describe, expect, it, vi } from "vitest";
import { uploadIsolatedGarment } from "@/lib/clothing-upload";

afterEach(() => vi.unstubAllGlobals());

describe("Automatic wardrobe upload", () => {
  it("saves only the extracted PNG, not the original screenshot", async () => {
    const file = new File(["screenshot"], "screenshot.jpg", { type: "image/jpeg" });
    const extract = vi.fn().mockResolvedValue({ image: "data:image/png;base64,isolated" });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, blob: async () => new Blob(["isolated"], { type: "image/png" }) }));
    const save = vi.fn().mockResolvedValue({ category: "top" });
    await expect(uploadIsolatedGarment(file, extract, save)).resolves.toEqual({ category: "top" });
    expect(extract.mock.calls[0]?.[0].get("file").name).toBe("screenshot.jpg");
    const saved = save.mock.calls[0]?.[0].get("file") as File;
    expect(saved.name).toBe("isolated-garment.png");
    expect(saved.type).toBe("image/png");
    const content = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsText(saved);
    });
    expect(content).toBe("isolated");
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("keeps the original photo when background removal fails, instead of showing an error", async () => {
    const save = vi.fn().mockResolvedValue({ category: "top" });
    const onFallback = vi.fn();
    const extract = vi.fn().mockRejectedValue(new Error("The result did not preserve the garment."));
    await expect(uploadIsolatedGarment(new File(["photo"], "photo.png", { type: "image/png" }), extract, save, onFallback)).resolves.toEqual({ category: "top" });
    expect((save.mock.calls[0]?.[0].get("file") as File).name).toBe("photo.png");
    expect(onFallback).toHaveBeenCalledTimes(1);
  });
  it("rejects invalid screenshots before analysis or saving", async () => {
    const extract = vi.fn(), save = vi.fn();
    await expect(uploadIsolatedGarment(new File(["file"], "file.svg", { type: "image/svg+xml" }), extract, save)).rejects.toThrow();
    expect(extract).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});