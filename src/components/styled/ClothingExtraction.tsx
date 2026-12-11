import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Download, ImagePlus, LoaderCircle, RotateCcw, ScanLine, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { extractClothing } from "@/lib/clothing-extraction.functions";
import { validateClothingFile } from "@/lib/clothing-validation";
import { addWardrobeItem } from "@/lib/wardrobe.functions";
import { wardrobeQuery } from "@/lib/wardrobe-query";

type Result = { image: string; original: string; category: string; garmentType: string; colours: string[] };

export function ClothingExtraction() {
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [focus, setFocus] = useState("");
  const [result, setResult] = useState<Result>();
  const [split, setSplit] = useState(50);
  const [saved, setSaved] = useState(false);
  const [fileError, setFileError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const extract = useServerFn(extractClothing);
  const add = useServerFn(addWardrobeItem);
  const qc = useQueryClient();

  useEffect(() => {
    if (!file) { setPreview(""); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const processing = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose an image first.");
      const data = new FormData();
      data.append("file", file);
      data.append("focus", focus);
      return extract({ data });
    },
    onSuccess: (data) => { setResult(data); setSaved(false); setSplit(50); },
  });
  const save = useMutation({
    mutationFn: async () => {
      if (!result) throw new Error("Extract a garment first.");
      const blob = await (await fetch(result.image)).blob();
      const data = new FormData();
      data.append("file", new File([blob], "extracted-garment.png", { type: "image/png" }));
      return add({ data });
    },
    onSuccess: async () => {
      setSaved(true);
      await qc.invalidateQueries({ queryKey: wardrobeQuery.queryKey });
      toast.success("Saved to your private wardrobe.");
    },
  });
  const busy = processing.isPending || save.isPending;
  function choose(next: File | undefined) {
    if (!next || busy) return;
    try { validateClothingFile(next); } catch (error) { setFileError(error instanceof Error ? error.message : "Invalid image."); return; }
    setFileError(""); setFile(next); setResult(undefined); setSaved(false); processing.reset(); save.reset();
  }
  function reset() {
    setFile(undefined); setResult(undefined); setFocus(""); setSaved(false); setFileError(""); processing.reset(); save.reset();
  }

  return <>
    <Button variant="outline" className="rounded-none" onClick={() => setOpen(true)}><ScanLine />Extract clothing</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-none p-5 sm:p-8" onInteractOutside={(e) => { if (busy) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle className="font-display text-3xl font-normal">The extraction studio</DialogTitle>
          <DialogDescription>Your garment, on its own.</DialogDescription>
        </DialogHeader>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose image for extraction" className="hidden" disabled={busy} onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        {!result && <>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex min-h-56 flex-col items-center justify-center border border-dashed border-border bg-muted/40 p-5 text-center" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); }}>
              {preview ? <img src={preview} alt="Original clothing photo preview" className="h-52 w-full object-contain" /> : <ImagePlus className="mb-4 size-9 text-muted-foreground" />}
              <Button variant="outline" className="mt-4 rounded-none" disabled={busy} onClick={() => input.current?.click()}><Upload />{file ? "Change image" : "Browse image"}</Button>
              <p className="mt-3 text-xs text-muted-foreground">Drop a JPG, PNG or WEBP · up to 10 MB</p>
            </div>
            <div className="flex flex-col justify-center gap-4">
              <div><label htmlFor="extraction-focus" className="text-xs uppercase tracking-widest">Garment to extract <span className="normal-case tracking-normal text-muted-foreground">(optional)</span></label><Input id="extraction-focus" value={focus} onChange={(e) => setFocus(e.target.value)} maxLength={100} placeholder="e.g. the blue shirt" disabled={busy} className="mt-2 rounded-none" /></div>
              <Button className="rounded-none" disabled={!file || busy} onClick={() => { setResult(undefined); processing.mutate(); }}>
                {processing.isPending ? <LoaderCircle className="motion-safe:animate-spin" /> : <ScanLine />}{processing.isPending ? "Extracting clothing…" : "Extract clothing"}
              </Button>
              <p className="text-xs leading-relaxed text-muted-foreground">AI-assisted results may differ in small details. Hidden or cropped designs may need a clearer photo.</p>
              <p className="text-xs text-muted-foreground">Product links will be available once the website-reading service is connected.</p>
            </div>
          </div>
          {processing.isPending && <div role="status" className="flex items-center gap-3 border-t border-border py-4 text-sm"><LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" />Detecting, isolating and checking your garment. This may take a few minutes.</div>}
        </>}
        {result && <>
          <p role="status" className="font-display text-xl italic">Your clothing extraction is ready.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <figure><div className="flex aspect-square items-center justify-center bg-muted"><img src={result.original} alt="Original clothing image" className="h-full w-full object-contain" /></div><figcaption className="mt-2 text-xs uppercase tracking-widest">Original</figcaption></figure>
            <figure><div className="transparency-grid aspect-square"><img src={result.image} alt="Extracted garment on a transparent background" className="h-full w-full object-contain" /></div><figcaption className="mt-2 text-xs uppercase tracking-widest">Extracted · transparent PNG</figcaption></figure>
          </div>
          <details className="border-y border-border py-3">
            <summary className="cursor-pointer text-sm">Before & after</summary>
            <div className="transparency-grid relative mx-auto mt-3 aspect-square max-w-sm overflow-hidden">
              <img src={result.image} alt="After extraction comparison" className="absolute inset-0 h-full w-full object-contain" />
              <img src={result.original} alt="Before extraction comparison" className="absolute inset-0 h-full w-full object-contain" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
            </div>
            <label className="mt-3 flex items-center gap-3 text-xs">Original<input aria-label="Before and after comparison" type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} className="min-w-0 flex-1 accent-primary" />Extracted</label>
          </details>
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3"><div><dt className="text-xs uppercase tracking-widest text-muted-foreground">Category</dt><dd className="mt-1 capitalize">{result.category}</dd></div><div><dt className="text-xs uppercase tracking-widest text-muted-foreground">Garment</dt><dd className="mt-1 capitalize">{result.garmentType}</dd></div><div><dt className="text-xs uppercase tracking-widest text-muted-foreground">Colours</dt><dd className="mt-1 capitalize">{result.colours.join(", ")}</dd></div></dl>
          <div className="flex flex-wrap gap-2">
            <Button className="rounded-none" disabled={busy || saved} onClick={() => save.mutate()}>{save.isPending ? <LoaderCircle className="motion-safe:animate-spin" /> : <Upload />}{saved ? "Saved to wardrobe" : save.isPending ? "Saving…" : "Save to wardrobe"}</Button>
            <Button asChild variant="outline" className="rounded-none"><a href={result.image} download="styled-extracted-garment.png"><Download />Download PNG</a></Button>
            <Button variant="outline" className="rounded-none" disabled={busy} onClick={() => { setResult(undefined); processing.mutate(); }}><RotateCcw />Retry extraction</Button>
            <Button variant="ghost" className="rounded-none" disabled={busy} onClick={reset}>Process another image</Button>
          </div>
        </>}
        {(fileError || processing.error || save.error) && <p role="alert" className="border border-destructive/30 p-3 text-sm text-destructive">{fileError || processing.error?.message || save.error?.message}</p>}
      </DialogContent>
    </Dialog>
  </>;
}