import { useEffect, useRef, useState } from "react";
import { X } from "@/components/design/icons";
import { cn } from "cn";
import { t } from "../../shared/i18n";
import {
  type CreatureLife,
  minutesOfStage,
  population,
  seedOf,
  settled,
  sizeOf,
  stageOf,
  step,
} from "../../shared/creature";
import { Button } from "@/components/ui/button";

/**
 * The small being (shared/creature.ts), in a fixed button at the bottom right: its cells blinking by
 * the Game of Life. A click opens its window over the screen: the whole being alive, its age, the time
 * spent together, how far the next stage is. It lives four generations a second while Jarvis is in
 * sight; given life again when it dies or freezes; given one more shape at each stage.
 */
export default function Creature(): React.JSX.Element | null {
  const [life, setLife] = useState<CreatureLife | null>(null);
  const [open, setOpen] = useState(false);
  // A preview of what it will become: its stages one after another, sped up; its real life untouched.
  const [preview, setPreview] = useState<number | null>(null);
  const shown = useRef<{
    grid: Uint8Array;
    n: number;
    stage: number;
    rebirth: number;
    oneAgo: Uint8Array | null;
  } | null>(null);
  useEffect(() => {
    if (preview === null || !life) return;
    shown.current = {
      grid: seedOf(preview, life.born),
      n: sizeOf(preview),
      stage: preview,
      rebirth: 0,
      oneAgo: null,
    };
    const live = setInterval(() => {
      const v = shown.current;
      if (!v) return;
      const next = step(v.grid, v.n);
      if (settled(next, v.oneAgo)) {
        v.rebirth += 1;
        v.grid = seedOf(v.stage, life.born, v.rebirth);
        v.oneAgo = null;
      } else {
        v.oneAgo = v.grid;
        v.grid = next;
      }
      redraw((x) => x + 1);
    }, 80);
    // Each stage a few seconds, then the next; after the last, the preview ends.
    const nextStage = setTimeout(
      () => setPreview((x) => (x === null || x >= 10 ? null : x + 1)),
      3500,
    );
    return () => {
      clearInterval(live);
      clearTimeout(nextStage);
    };
  }, [preview, life]);
  const [, redraw] = useState(0);
  const being = useRef<{
    grid: Uint8Array;
    n: number;
    stage: number;
    rebirth: number;
    generation: number;
    twoAgo: Uint8Array | null;
    oneAgo: Uint8Array | null;
  } | null>(null);

  useEffect(() => {
    // A Jarvis started before the being has no `creature` yet.
    if (typeof window.atelier.creature !== "function") return;
    const read = (): void =>
      void window.atelier
        .creature()
        .then(setLife)
        .catch(() => undefined);
    read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!life) return;
    const stage = stageOf(life.minutes);
    // Born, or grown a stage: its body drawn again, one shape more.
    if (!being.current || being.current.stage !== stage) {
      const rebirth = being.current?.rebirth ?? 0;
      being.current = {
        grid: seedOf(stage, life.born, rebirth),
        n: sizeOf(stage),
        stage,
        rebirth,
        generation: 0,
        twoAgo: null,
        oneAgo: null,
      };
    }
    const timer = setInterval(() => {
      const b = being.current;
      if (!b || document.hidden) return;
      const next = step(b.grid, b.n);
      if (settled(next, b.oneAgo)) {
        // It stopped living: given life again, a new draw of the same stage.
        b.rebirth += 1;
        b.grid = seedOf(b.stage, life.born, b.rebirth);
        b.twoAgo = b.oneAgo = null;
      } else {
        b.twoAgo = b.oneAgo;
        b.oneAgo = b.grid;
        b.grid = next;
      }
      b.generation += 1;
      redraw((x) => x + 1);
    }, 250);
    return () => clearInterval(timer);
  }, [life]);

  const b = being.current;
  if (!life || !b) return null;
  const stage = b.stage;
  const from = minutesOfStage(stage);
  const to = minutesOfStage(stage + 1);
  return (
    <>
      {/* Open, its panel has its own close: the button steps aside, off the panel's card. */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen((x) => !x)}
          title={t("creature.title")}
          aria-label={t("creature.title")}
          className={cn(
            "fixed right-4 bottom-11 z-50 flex size-9 items-center justify-center rounded-lg border bg-card shadow-md hover:border-foreground/40",
            open && "border-foreground/40",
          )}
        >
          <Cells grid={b.grid} n={b.n} size={28} crop={9} />
        </button>
      )}
      {open && (
        // A panel down the whole right side, from under the title bar to the footer, over the page.
        <div className="anim-arrive fixed top-10 right-0 bottom-8 z-40 flex w-[420px] flex-col border-l bg-surface-panneau shadow-2xl">
          <div className="flex shrink-0 items-center gap-2 border-b px-4 py-3">
            <span className="flex-1 text-ui font-medium">
              {t("creature.title")}
            </span>
            <span className="font-mono text-note text-muted-foreground">
              {t("creature.stage", { stage })}
            </span>
            <Button
              variant="ghost"
              size="icon"
              className="size-6 text-muted-foreground"
              onClick={() => setOpen(false)}
              aria-label={t("common.close")}
            >
              <X className="size-3.5" />
            </Button>
          </div>
          {/* Its world: a grid of small squares over the whole panel, the being alive at its centre. */}
          <div className="relative min-h-0 flex-1 bg-background">
            {preview !== null && shown.current ? (
              <World grid={shown.current.grid} n={shown.current.n} />
            ) : (
              <World grid={b.grid} n={b.n} />
            )}
            {preview !== null && (
              <span className="absolute top-3 left-3 rounded-none bg-surface-panneau/90 px-1.5 py-0.5 font-mono text-note text-muted-foreground">
                {t("creature.previewStage", {
                  stage: preview,
                  time: hours(minutesOfStage(preview)),
                })}
              </span>
            )}
            <div className="absolute inset-x-3 bottom-3 flex flex-col gap-3 rounded-lg border bg-surface-panneau/95 p-3 shadow-lg">
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ui">
                <dt className="text-muted-foreground">{t("creature.born")}</dt>
                <dd>
                  {new Date(life.born).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </dd>
                <dt className="text-muted-foreground">
                  {t("creature.together")}
                </dt>
                <dd>{hours(life.minutes)}</dd>
                <dt className="text-muted-foreground">{t("creature.alive")}</dt>
                <dd className="font-mono tabular-nums">
                  {population(b.grid)} ·{" "}
                  {t("creature.generation", { n: b.generation })}
                </dd>
              </dl>
              <div className="flex flex-col gap-1">
                <span className="relative h-1.5 overflow-hidden rounded-full bg-foreground/10">
                  <span
                    className="absolute inset-y-0 left-0 rounded-full bg-foreground/55"
                    style={{
                      width: `${Math.min(100, ((life.minutes - from) / (to - from)) * 100)}%`,
                    }}
                  />
                </span>
                <span className="text-note text-muted-foreground">
                  {t("creature.next", { time: hours(to - life.minutes) })}
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 self-start text-ui"
                onClick={() => setPreview((x) => (x === null ? 0 : null))}
              >
                {preview === null
                  ? t("creature.preview")
                  : t("creature.stopPreview")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/** The grid drawn: living cells in the text's colour; `crop`: only its middle, for the button. */
function Cells({
  grid,
  n,
  size,
  crop,
}: {
  grid: Uint8Array;
  n: number;
  size: number;
  crop?: number;
}): React.JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = size * ratio;
    canvas.height = size * ratio;
    g.scale(ratio, ratio);
    g.clearRect(0, 0, size, size);
    g.fillStyle = getComputedStyle(canvas).color;
    const side = crop ? Math.min(crop, n) : n;
    const start = Math.floor((n - side) / 2);
    const cell = size / side;
    for (let r = 0; r < side; r++)
      for (let c = 0; c < side; c++)
        if (grid[(start + r) * n + (start + c)])
          g.fillRect(
            c * cell + cell * 0.1,
            r * cell + cell * 0.1,
            cell * 0.8,
            cell * 0.8,
          );
  });
  return (
    <canvas
      ref={ref}
      className="text-foreground/85"
      style={{ width: size, height: size }}
    />
  );
}

/** « 3 h 20 », « 12 min »: time spent together. */
function hours(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  return m < 60
    ? `${m} min`
    : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}

/** The size of one cell of its world, in pixels. */
const CELL = 8;

/**
 * Its world: the whole space as a grid of small squares, faint, and the being's own grid at its centre,
 * its living cells filled. Redrawn at each generation and when the panel changes size.
 */
function World({
  grid,
  n,
}: {
  grid: Uint8Array;
  n: number;
}): React.JSX.Element {
  const box = useRef<HTMLDivElement>(null);
  const ref = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const o = new ResizeObserver(() =>
      setSize({ w: el.clientWidth, h: el.clientHeight }),
    );
    o.observe(el);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g || !size.w) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = size.w * ratio;
    canvas.height = size.h * ratio;
    g.scale(ratio, ratio);
    g.clearRect(0, 0, size.w, size.h);
    const ink = getComputedStyle(canvas).color;
    const cols = Math.floor(size.w / CELL);
    const rows = Math.floor(size.h / CELL);
    // The world's squares, barely there.
    g.globalAlpha = 0.07;
    g.fillStyle = ink;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        g.fillRect(c * CELL + 1, r * CELL + 1, CELL - 2, CELL - 2);
    // The being, at the centre.
    g.globalAlpha = 0.9;
    const left = Math.floor((cols - n) / 2);
    const top = Math.floor((rows - n) / 2) - 4;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (grid[r * n + c])
          g.fillRect(
            (left + c) * CELL + 1,
            (top + r) * CELL + 1,
            CELL - 2,
            CELL - 2,
          );
  });
  return (
    <div ref={box} className="absolute inset-0">
      <canvas
        ref={ref}
        className="text-foreground"
        style={{ width: size.w, height: size.h }}
      />
    </div>
  );
}
