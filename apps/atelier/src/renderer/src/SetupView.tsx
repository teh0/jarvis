import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  FileText,
  Folder,
  FolderTree,
  GitCompare,
  MessageSquare,
  PanelRight,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import { cn } from "cn";
import type { Ask } from "../../shared/entities";
import type { Project } from "../../shared/types";
import type { ChatItem } from "../../shared/chat";
import {
  EMPTY_SKETCH,
  sketchStarted,
  type ProjectSketch,
} from "../../shared/sketch";
import { t } from "../../shared/i18n";
import { PropertyGroup } from "@/components/design/properties";
import { EmptyRow } from "@/components/design/settings";
import { StateIcon } from "@/components/design/state";
import { Shortcut } from "@/components/design/misc";
import { Button } from "@/components/ui/button";
import ChatThread, { answerOf, targetOf, verbOf } from "./ChatThread";
import Changes from "./Changes";
import { AskView, Inline, optionLabel, questionParts } from "./AskView";
import StackLogo, { hasLogo } from "./StackLogo";
import LivingField from "./LivingField";
import { useChat } from "./useChat";

/**
 * The setup of a project, as an interview (Theo, 2026-10-15): a black screen, one question at a
 * time — a question that wants a piece of information (the Figma link) has its field.
 * The chapters run along the top; the conversation (⌘J) and the project as it takes shape open at
 * the side. The questions come by rounds and show one by one; the project is what the session
 * declares with project_sketch: Jarvis decides nothing of what is drawn.
 */
export default function SetupView({
  project,
  revision = false,
  onClose,
}: {
  project: Project;
  /** a revision: the foundation exists; the AI rereads each piece against today's code */
  revision?: boolean;
  onClose: () => void;
}): React.JSX.Element {
  const [session, setSession] = useState<{
    key: string;
    folder: string;
    cwd: string;
    alive: boolean;
  } | null>(null);
  const [failure, setFailure] = useState("");
  const [asks, setAsks] = useState<Ask[]>([]);
  const [sketch, setSketch] = useState<ProjectSketch>(EMPTY_SKETCH);
  const [side, setSide] = useState<
    "conversation" | "project" | "changes" | "structure" | null
  >(null);
  // The structure stays in sight at the right from its first line (Theo, 2026-10-15: « l'aperçu du
  // tree sur la droite, l'IA le fait évoluer au fil de la conversation »), unless closed.
  const [structureClosed, setStructureClosed] = useState(false);
  // What the setup changed in the repo so far, commits and files not yet committed: the Modifs door.
  const [changed, setChanged] = useState(0);
  const [applied, setApplied] = useState<string | null>(null);
  useEffect(() => {
    if (!session?.cwd) return;
    const read = (): void =>
      void window.atelier
        .repoBranchDiff(session.cwd)
        .then((r) =>
          setChanged(r ? r.commits.length + r.uncommitted.length : 0),
        )
        .catch(() => undefined);
    read();
    const timer = setInterval(read, 5000);
    return () => clearInterval(timer);
  }, [session?.cwd]);

  const readSession = (): void =>
    void window.atelier
      .projectSession(project.path, "setup")
      .then(
        (d) =>
          d &&
          setSession({
            key: d.key,
            folder: d.folder,
            cwd: d.cwd,
            alive: d.alive,
          }),
      );
  const start = (): void =>
    void window.atelier
      .startProjectSession(project.path, "setup", revision)
      .then((r) => (r.ok ? readSession() : setFailure(r.reason)));

  useEffect(() => {
    start();
    // Whether it still runs: the screen offers to resume once it stopped.
    const timer = setInterval(readSession, 3000);
    return () => clearInterval(timer);
  }, [project.path]);

  useEffect(() => {
    const read = (): void =>
      void window.atelier.setupView
        .sketch(project.path)
        .then(setSketch)
        .catch(() => undefined);
    read();
    const timer = setInterval(read, 1500);
    return () => clearInterval(timer);
  }, [project.path]);

  useEffect(() => {
    if (!session?.folder) return;
    void window.atelier.openDraft(session.folder).then((d) => setAsks(d.asks));
    return window.atelier.onDraftChange(
      (which, d) => which === session.folder && setAsks(d.asks),
    );
  }, [session?.folder]);

  // ⌘J opens the conversation, as everywhere a session talks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "j" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSide((x) => (x === "conversation" ? null : "conversation"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // The folder's files, open from the start (Theo, 2026-10-16: « comme si on l'ouvrait dans VS Code »).
  const shown = side ?? (!structureClosed ? "structure" : null);
  const done =
    sketch.chapters.length > 0 &&
    sketch.chapters.every((c) => c.state === "done" || c.state === "skipped");

  return (
    <div className="dark absolute inset-0 z-30 flex flex-col overflow-hidden bg-[#050505] text-foreground">
      <header className="relative z-20 flex h-11 shrink-0 items-center gap-2 px-3">
        <Button
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground"
          onClick={onClose}
          aria-label={t("common.close")}
        >
          <X className="size-4" />
        </Button>
        <span className="min-w-0 truncate text-ui text-muted-foreground">
          {t("setupSession.title")} · {project.name}
        </span>
        <nav className="mx-auto flex min-w-0 items-center gap-4 overflow-hidden text-note">
          {sketch.chapters.map((c, i) => {
            // Declared done, but its piece isn't committed: said, not proven.
            const unproven =
              c.state === "done" && sketch.proven?.[c.name] === false;
            return (
              <span
                key={`${i}:${c.name}`}
                className={cn(
                  "flex shrink-0 items-center gap-1.5",
                  c.state === "active"
                    ? "text-foreground"
                    : c.state === "done"
                      ? "text-muted-foreground"
                      : "text-muted-foreground/50",
                  unproven && "text-etat-attention-texte",
                  c.state === "skipped" && "line-through",
                )}
                title={unproven ? t("setupView.unproven") : c.note || undefined}
              >
                {c.state === "active" && (
                  <StateIcon state="active" muted size={11} />
                )}
                {c.state === "done" &&
                  (unproven ? (
                    <StateIcon state="waitingOnYou" size={11} />
                  ) : (
                    <Check className="size-3" />
                  ))}
                {c.name}
              </span>
            );
          })}
        </nav>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 text-ui text-muted-foreground"
          onClick={() =>
            setSide((x) => (x === "conversation" ? null : "conversation"))
          }
        >
          <MessageSquare className="size-3.5" />
          {t("setupView.conversation")}{" "}
          <Shortcut keys="⌘J" className="text-muted-foreground" />
        </Button>
        {
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-ui text-muted-foreground"
            onClick={() => {
              if (shown === "structure") {
                setSide(null);
                setStructureClosed(true);
              } else setSide("structure");
            }}
          >
            <FolderTree className="size-3.5" />
            {t("setupView.files")}
          </Button>
        }
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 text-ui text-muted-foreground"
          onClick={() => setSide((x) => (x === "changes" ? null : "changes"))}
        >
          <GitCompare className="size-3.5" />
          {t("setupView.changes")}
          {changed > 0 && (
            <span className="font-mono text-foreground/80">{changed}</span>
          )}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 gap-1.5 text-ui text-muted-foreground"
          onClick={() => setSide((x) => (x === "project" ? null : "project"))}
        >
          <PanelRight className="size-3.5" />
          {t("setupView.map.title")}
        </Button>
        {session?.alive ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-ui text-muted-foreground"
            onClick={() =>
              void window.atelier
                .stopProjectSession(project.path, "setup")
                .then(readSession)
            }
          >
            <Square className="size-3" />
            {t("discussion.stop")}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-7 gap-1.5 text-ui"
            onClick={start}
          >
            <RotateCcw className="size-3.5" />
            {t("setupView.resume")}
          </Button>
        )}
      </header>

      <div className="relative flex min-h-0 flex-1">
        {failure ? (
          <p className="m-auto max-w-[600px] text-ui text-etat-danger-texte">
            {failure}
          </p>
        ) : session ? (
          <Interview
            chatKey={session.key}
            project={project.path}
            cwd={session.cwd}
            folder={session.folder}
            ask={asks[0] ?? null}
            sketch={sketch}
            alive={session.alive}
            done={done}
            onSent={(qid) => setAsks((l) => l.filter((x) => x.qid !== qid))}
            onRecap={() => setSide("project")}
            onResume={start}
            onClose={onClose}
          />
        ) : null}

        {/* The two doors open at the side, over the interview. */}
        {shown === "structure" && (
          <aside className="anim-arrive flex w-[420px] shrink-0 flex-col border-l bg-surface-panneau">
            <Explorer project={project.path} s={sketch} />
          </aside>
        )}
        {session && shown === "conversation" && (
          <aside className="anim-arrive flex w-[480px] shrink-0 flex-col border-l bg-surface-panneau">
            <ChatThread
              chatKey={session.key}
              project={project.path}
              cwd={session.cwd}
              folder={session.folder}
              ask={null}
              onOpenInside={(u) => window.open(u, "_blank")}
            />
          </aside>
        )}
        {session && shown === "changes" && (
          <aside className="anim-arrive flex w-[720px] shrink-0 flex-col border-l bg-surface-panneau">
            <Changes cwd={session.cwd} />
          </aside>
        )}
        {shown === "project" && (
          <aside className="anim-arrive w-[340px] shrink-0 border-l bg-surface-panneau">
            {session ? (
              <ProjectSide
                chatKey={session.key}
                project={project.path}
                s={sketch}
                root={session.cwd}
              />
            ) : (
              <ProjectMap s={sketch} root={project.path} answers={[]} />
            )}
          </aside>
        )}
      </div>

      {/* What the setup changed in the repo, always in sight: to read, then to apply. */}
      {(changed > 0 || applied !== null) && (
        <ApplyBar
          project={project.path}
          changed={changed}
          applied={applied}
          onApplied={setApplied}
          onSee={() => setSide("changes")}
        />
      )}
    </div>
  );
}

/** The last thing Jarvis said, and what it does right now — itself, or the subagents working for it. */
function nowOf(
  items: ChatItem[],
  cwd: string,
): { said: string; doing: string; helpers: string } {
  const said = [...items].reverse().find((i) => i.kind === "ai");
  // Subagents run in the background: the session waits, they read. Their own words, and their last tool.
  const working = items.filter(
    (i): i is Extract<ChatItem, { kind: "agent" }> =>
      i.kind === "agent" && i.working === true,
  );
  const helpers = working
    .map((a) =>
      [
        String((a.call.input as Record<string, unknown>).description ?? ""),
        a.progress?.lastTool ? verbOf(a.progress.lastTool) : "",
      ]
        .filter(Boolean)
        .join(" · "),
    )
    .join("  ·  ");
  const tools = [...items]
    .reverse()
    .find((i) => i.kind === "tools" || i.kind === "agent");
  let doing = "";
  if (tools?.kind === "tools") {
    const c =
      tools.calls.find((x) => x.status === "running") ?? tools.calls.at(-1);
    // A command says what it's for in its own words (Claude Code's `description`): that, rather than
    // the command itself, which can run for lines.
    const why = String(
      (c?.input as Record<string, unknown> | undefined)?.description ?? "",
    ).trim();
    if (c)
      doing =
        why || [verbOf(c.name), targetOf(c, cwd)].filter(Boolean).join(" ");
  } else if (tools?.kind === "agent")
    doing = String(
      (tools.call.input as Record<string, unknown>).description ?? "",
    );
  return { said: said?.kind === "ai" ? said.text : "", doing, helpers };
}

type Answered = { header: string; question: string; answer: string };

/**
 * Every question asked and its answer, in order: the recap that builds up as the interview goes.
 * A round's answer comes back as one text, a « Réponse : » line per question.
 */
function answersOf(items: ChatItem[]): Answered[] {
  return items.flatMap((i) => {
    if (i.kind !== "question" || i.call.status === "running" || !i.call.result)
      return [];
    const said = [...i.call.result.matchAll(/R[ée]ponse\s*:\s*(.+)/g)].map(
      (m) => m[1].trim(),
    );
    return i.questions.map((q, k) => ({
      header: q.header,
      question: q.question,
      answer:
        said[k] ?? (i.questions.length === 1 ? answerOf(i.call.result) : ""),
    }));
  });
}

/** The project panel, with the session's answers: it reads the conversation for them. */
function ProjectSide({
  chatKey,
  project,
  s,
  root,
}: {
  chatKey: string;
  project: string;
  s: ProjectSketch;
  root: string;
}): React.JSX.Element {
  const { s: chat } = useChat(chatKey, project);
  return <ProjectMap s={s} root={root} answers={answersOf(chat.items)} />;
}

/** The last answer given: a line at the foot, the thread you came along. */
function lastAnswer(items: ChatItem[]): string {
  const q = [...items]
    .reverse()
    .find(
      (i) =>
        i.kind === "question" && i.call.status !== "running" && i.call.result,
    );
  if (!q || q.kind !== "question") return "";
  const header = q.questions.at(-1)?.header ?? "";
  const answer = answerOf(q.call.result).split(" · ").at(-1) ?? "";
  return header ? `${header} : ${answer}` : answer;
}

function Interview({
  chatKey,
  project,
  cwd,
  folder,
  ask,
  sketch,
  alive,
  done,
  onSent,
  onRecap,
  onResume,
  onClose,
}: {
  chatKey: string;
  project: string;
  cwd: string;
  folder: string;
  ask: Ask | null;
  sketch: ProjectSketch;
  alive: boolean;
  done: boolean;
  onSent: (qid: string) => void;
  onRecap: () => void;
  onResume: () => void;
  onClose: () => void;
}): React.JSX.Element {
  const { s } = useChat(chatKey, project);
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  useEffect(() => {
    setI(0);
    setAnswers({});
  }, [ask?.qid]);

  const q = ask?.questions[i] ?? null;
  const answer = (r: string): void => {
    if (!ask || !r) return;
    const all = { ...answers, [i]: r };
    setAnswers(all);
    const next = ask.questions.findIndex((_, k) => !all[k]);
    if (next >= 0) return setI(next);
    // The round goes out whole, as everywhere.
    const text = ask.questions
      .map(
        (x, k) =>
          `${x.header || `Q${k + 1}`} — ${x.question}\nRéponse : ${all[k]}`,
      )
      .join("\n\n");
    void window.atelier.replyAsk(folder, ask.qid, text);
    onSent(ask.qid);
  };

  const { said, doing, helpers } = nowOf(s.items, cwd);
  // What the living tissue reacts to: each thing Jarvis does, whether it works, waits, which phase.
  const activity = s.items.reduce(
    (n, x) =>
      n +
      (x.kind === "tools"
        ? x.calls.length
        : x.kind === "agent"
          ? 1 + (x.progress?.tools ?? 0)
          : 0),
    0,
  );
  const phase = sketch.chapters.findIndex((c) => c.state === "active");
  // A new phase is a moment: the words step aside while the tissue draws its shape, then come back.
  const [shaping, setShaping] = useState(false);
  const seenPhase = useRef(phase);
  useEffect(() => {
    if (phase === seenPhase.current) return;
    seenPhase.current = phase;
    if (phase < 0) return;
    setShaping(true);
    const timer = setTimeout(() => setShaping(false), 2600);
    return () => clearTimeout(timer);
  }, [phase]);
  const first = said.split(/\n\s*\n/)[0] ?? "";
  const thread = lastAnswer(s.items);

  return (
    <main className="relative flex min-h-0 min-w-0 flex-1 flex-col items-center overflow-y-auto">
      <LivingField
        activity={activity}
        busy={s.busy || helpers !== ""}
        waiting={q !== null}
        phase={phase}
      />
      {/* The fade sits on its own wrapper: the arrival's animation would hold the opacity otherwise. */}
      <div
        className={cn(
          "relative z-10 my-auto flex w-full justify-center transition-opacity duration-700",
          shaping && "pointer-events-none opacity-0",
        )}
      >
        <div
          key={q ? `${ask?.qid}:${i}` : "now"}
          className="anim-arrive flex w-full max-w-[640px] flex-col gap-5 px-6 py-16"
        >
          {q ? (
            <>
              <div className="flex flex-col items-center gap-2 text-center">
                <span className="font-mono text-note text-muted-foreground">
                  {[
                    q.header,
                    ask && ask.questions.length > 1
                      ? `${i + 1}/${ask.questions.length}`
                      : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                <p className="text-[22px] leading-[30px] font-semibold">
                  <Inline text={questionParts(q).question} />
                </p>
                {questionParts(q).lead && (
                  <p className="text-lecture text-muted-foreground">
                    <Inline text={questionParts(q).lead} />
                  </p>
                )}
              </div>
              <AskView
                key={`${ask?.qid}:${i}`}
                bare
                q={q}
                position={i + 1}
                total={ask?.questions.length ?? 1}
                initial={answers[i] ?? ""}
                onAnswer={answer}
                secondary={{
                  label: t("creation.question.skip"),
                  run: () =>
                    answer(
                      t("creation.question.skipped", {
                        answer: optionLabel(
                          (q.options.find((o) => o.recommended) ?? q.options[0])
                            ?.label ?? "",
                        ),
                      }),
                    ),
                }}
              />
            </>
          ) : sketch.chapters.some(
              (c) => c.name === "Créer" && c.state === "active",
            ) ? (
            <SkeletonLaying s={sketch} doing={s.busy ? doing : ""} />
          ) : done ? (
            <div className="flex flex-col items-center gap-3 text-center">
              <p className="text-[22px] leading-[30px] font-semibold">
                {t("setupView.ready")}
              </p>
              {first && (
                <p className="max-w-[72ch] text-lecture text-muted-foreground">
                  <Inline text={first} />
                </p>
              )}
              <Button size="sm" className="mt-2" onClick={onClose}>
                {t("setupView.toProject")}
              </Button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-center">
              <p className="max-w-[60ch] text-[17px] leading-[26px] font-medium whitespace-pre-line">
                <Inline text={first || t("setupView.reading")} />
              </p>
              {s.busy && doing && (
                <span className="flex w-full max-w-[60ch] min-w-0 items-center justify-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" muted size={12} />
                  <span className="min-w-0 truncate">{doing}</span>
                </span>
              )}
              {helpers && (
                <span className="flex w-full max-w-[60ch] min-w-0 items-center justify-center gap-2 text-ui text-muted-foreground">
                  <StateIcon state="active" muted size={12} />
                  <span className="min-w-0 truncate" title={helpers}>
                    {t("setupView.helpers")} {helpers}
                  </span>
                </span>
              )}
              {!alive && (
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3 gap-1.5"
                  onClick={onResume}
                >
                  <RotateCcw className="size-3.5" />
                  {t("setupView.resume")}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {thread && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-4">
          <button
            type="button"
            onClick={onRecap}
            title={t("setupView.map.answers")}
            className="pointer-events-auto flex max-w-[80%] items-center gap-2 truncate rounded-md px-2 py-1 text-note text-muted-foreground/70 hover:bg-accent hover:text-muted-foreground"
          >
            <Check className="size-3 shrink-0" />
            <span className="truncate">{thread}</span>
          </button>
        </div>
      )}
    </main>
  );
}

/**
 * A property whose value may run on several lines: the panel's label and value, the label on the
 * value's first line rather than centred on the block; a stake carries its state in gray.
 */
function Row({
  name,
  done,
  children,
}: {
  name: string;
  done?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <div className="flex gap-2 px-1 py-1" title={name}>
      <dt className="w-[92px] shrink-0 truncate text-note leading-5 text-muted-foreground">
        {name}
      </dt>
      <dd className="flex min-w-0 flex-1 gap-1.5 text-ui">
        {done !== undefined && (
          <StateIcon
            state={done ? "done" : "pending"}
            muted
            size={11}
            className="mt-[4.5px] shrink-0"
          />
        )}
        <span className="min-w-0">{children}</span>
      </dd>
    </div>
  );
}

/** A part's stacks that have a logo: an unknown one is said in words, never a blank chip. */
const known = (stacks: string[]): string[] =>
  stacks.filter((x) => hasLogo(x)).slice(0, 3);

/**
 * The project as the session declared it, in the properties panel's shape (« Panneau de
 * propriétés »): the product, its stakes, its parts, the structure in 32 px rows as the setup's tree,
 * what's left to complete.
 */
function ProjectMap({
  s,
  root,
  answers,
}: {
  s: ProjectSketch;
  root: string;
  answers: Answered[];
}): React.JSX.Element {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-1.5 border-b px-4 text-note">
        <span className="shrink-0 font-medium text-foreground">
          {t("setupView.map.title")}
        </span>
        <span className="min-w-0 truncate font-mono text-muted-foreground">
          {root.replace(/^\/Users\/[^/]+/, "~")}
        </span>
      </div>
      {!sketchStarted(s) && answers.length === 0 ? (
        <EmptyRow>{t("setupView.map.empty")}</EmptyRow>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {s.product.name && (
            <PropertyGroup title={t("setupView.map.product")}>
              <Row name={t("setupView.map.name")}>{s.product.name}</Row>
              {s.product.pitch && (
                <Row name={t("setupView.map.pitch")}>{s.product.pitch}</Row>
              )}
              {s.product.audience && (
                <Row name={t("setupView.map.audience")}>
                  {s.product.audience}
                </Row>
              )}
              {s.product.source && (
                <Row name={t("setupView.map.source")}>{s.product.source}</Row>
              )}
            </PropertyGroup>
          )}
          {s.stakes.length > 0 && (
            <PropertyGroup title={t("setupView.map.stakes")}>
              {s.stakes.map((k) => (
                <Row key={k.label} name={k.label} done={Boolean(k.decided)}>
                  <span className={cn(!k.decided && "text-muted-foreground")}>
                    {k.decided || k.from}
                  </span>
                </Row>
              ))}
            </PropertyGroup>
          )}
          {s.parts.length > 0 && (
            <PropertyGroup title={t("setupView.map.parts")}>
              {s.parts.map((p) => (
                <div
                  key={p.name}
                  className="flex h-8 items-center gap-2 px-1 text-ui"
                >
                  <span className="flex w-[50px] shrink-0 items-center gap-1">
                    {known(p.stacks).length ? (
                      known(p.stacks).map((x) => (
                        <StackLogo key={x} stack={x} size={14} />
                      ))
                    ) : (
                      <StateIcon state="pending" muted size={11} />
                    )}
                  </span>
                  <span
                    className={cn(
                      "min-w-0 truncate",
                      !p.decided && "text-muted-foreground",
                    )}
                  >
                    {p.name}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">
                    {p.stacks.join(", ") || p.role}
                  </span>
                </div>
              ))}
            </PropertyGroup>
          )}
          {answers.length > 0 && (
            <PropertyGroup title={t("setupView.map.answers")}>
              {answers.map((a, k) => (
                <div
                  key={k}
                  className="flex flex-col gap-0.5 px-1 py-1.5"
                  title={a.question}
                >
                  <span className="text-note text-muted-foreground">
                    <Inline text={a.header || a.question} />
                  </span>
                  <span className="text-ui">
                    <Inline text={a.answer || "—"} />
                  </span>
                </div>
              ))}
            </PropertyGroup>
          )}
          {s.todo.length > 0 && (
            <PropertyGroup title={t("setupView.map.todo")}>
              {s.todo.map((x) => (
                <div
                  key={x}
                  className="flex min-h-7 items-center gap-2 px-1 text-ui"
                >
                  <StateIcon
                    state="pending"
                    muted
                    size={11}
                    className="shrink-0"
                  />
                  <span className="min-w-0">{x}</span>
                </div>
              ))}
            </PropertyGroup>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The setup's changes, applied by the person (Theo, 2026-10-15): what changed, a look at it, then one
 * click — the branch pushed, its PR merged. Before it, what goes to main: the folders it touches, since
 * a push there may deploy (the project's release.md says what).
 */
function ApplyBar({
  project,
  changed,
  applied,
  onApplied,
  onSee,
}: {
  project: string;
  changed: number;
  applied: string | null;
  onApplied: (url: string) => void;
  onSee: () => void;
}): React.JSX.Element {
  const [step, setStep] = useState<"idle" | "confirm" | "applying">("idle");
  const [preview, setPreview] = useState<{
    commits: number;
    folders: string[];
    dirty: boolean;
  } | null>(null);
  const [failure, setFailure] = useState("");
  const confirm = (): void => {
    setFailure("");
    void window.atelier.setupView.applyPreview(project).then((p) => {
      setPreview(p);
      setStep("confirm");
    });
  };
  const apply = (): void => {
    setStep("applying");
    void window.atelier.setupView.apply(project).then((r) => {
      setStep("idle");
      if (r.ok) onApplied(r.url);
      else setFailure(r.reason);
    });
  };
  return (
    <footer className="flex min-h-12 shrink-0 items-center gap-3 border-t bg-surface-panneau px-4 py-2 text-ui">
      {applied !== null && changed === 0 ? (
        <>
          <StateIcon state="done" size={14} />
          <span className="min-w-0 flex-1">{t("setupView.applied")}</span>
          {applied && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-ui"
              onClick={() => window.open(applied, "_blank")}
            >
              {t("setupView.openPr")}
            </Button>
          )}
        </>
      ) : step === "confirm" && preview ? (
        <>
          <GitCompare className="size-4 shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1">
            {preview.dirty
              ? t("setupView.applyDirty")
              : t("setupView.applyConfirm", {
                  count: preview.commits,
                  folders: preview.folders.join(", "),
                })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-ui"
            onClick={() => setStep("idle")}
          >
            {t("common.cancel")}
          </Button>
          {!preview.dirty && (
            <Button size="sm" className="h-7 text-ui" onClick={apply}>
              {t("setupView.apply")}
            </Button>
          )}
        </>
      ) : (
        <>
          <GitCompare className="size-4 shrink-0 text-muted-foreground" />
          <span
            className={cn(
              "min-w-0 flex-1",
              failure && "text-etat-danger-texte",
            )}
          >
            {step === "applying"
              ? t("setupView.applying")
              : failure || t("setupView.changedCount", { count: changed })}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-ui"
            onClick={onSee}
          >
            {t("setupView.seeChanges")}
          </Button>
          <Button
            size="sm"
            className="h-7 text-ui"
            disabled={step === "applying"}
            onClick={confirm}
          >
            {t("setupView.applyChanges")}
          </Button>
        </>
      )}
    </footer>
  );
}

/** While the skeleton is laid: where it stands at the centre; the structure ticks itself at the right. */
function SkeletonLaying({
  s,
  doing,
}: {
  s: ProjectSketch;
  doing: string;
}): React.JSX.Element {
  const laid = s.tree.filter((l) => l.state === "done").length;
  const counted = s.tree.some((l) => l.state !== "planned");
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <p className="text-[22px] leading-[30px] font-semibold">
        {t("setupView.skeleton.title")}{" "}
        {counted && (
          <span className="font-mono text-[17px] text-muted-foreground tabular-nums">
            {laid}/{s.tree.length}
          </span>
        )}
      </p>
      {doing && (
        <span className="flex w-full max-w-[60ch] min-w-0 items-center justify-center gap-2 text-ui text-muted-foreground">
          <StateIcon state="active" muted size={12} />
          <span className="min-w-0 truncate">{doing}</span>
        </span>
      )}
    </div>
  );
}

/** A folder of the explorer: its own files and sub-folders, by name. */
type Dir = {
  name: string;
  path: string;
  dirs: Map<string, Dir>;
  files: FolderFile[];
};
type FolderFile = { path: string; mark: "U" | "M" | ""; changedAt: number };

/**
 * The setup's folder as an IDE shows it (Theo, 2026-10-16): read from the disk, from the first second —
 * each file as the session writes it, its git mark (U new, M modified, nothing once committed), the
 * last touched lit a moment; folders fold. The session's words come beside: a folder it described
 * has its note and its stack's logo. The files themselves are the disk's, never declared.
 */
function Explorer({
  project,
  s,
}: {
  project: string;
  s: ProjectSketch;
}): React.JSX.Element {
  const [files, setFiles] = useState<FolderFile[]>([]);
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [, tick] = useState(0);
  useEffect(() => {
    if (typeof window.atelier.setupView.files !== "function") return;
    const read = (): void =>
      void window.atelier.setupView
        .files(project)
        .then(setFiles)
        .catch(() => undefined);
    read();
    const timer = setInterval(() => {
      read();
      tick((n) => n + 1);
    }, 1500);
    return () => clearInterval(timer);
  }, [project]);

  // The session's words, by the full path of each line it declared (its indentation nests them).
  const words = new Map<string, { note: string; stack: string }>();
  const parents: string[] = [];
  for (const l of s.tree) {
    const depth = (l.path.match(/^ */)?.[0].length ?? 0) / 2;
    parents.length = depth;
    const full = [...parents, l.path.trim().replace(/\/$/, "")]
      .filter(Boolean)
      .join("/");
    parents.push(l.path.trim().replace(/\/$/, ""));
    words.set(full, { note: l.note, stack: l.stack });
  }

  const root: Dir = { name: "", path: "", dirs: new Map(), files: [] };
  for (const f of files) {
    const parts = f.path.split("/");
    let d = root;
    for (const name of parts.slice(0, -1)) {
      const path = d.path ? `${d.path}/${name}` : name;
      if (!d.dirs.has(name))
        d.dirs.set(name, { name, path, dirs: new Map(), files: [] });
      d = d.dirs.get(name)!;
    }
    d.files.push(f);
  }
  const toCommit = files.filter((f) => f.mark).length;
  const now = Date.now();
  const marked = (d: Dir): boolean =>
    d.files.some((f) => f.mark) || [...d.dirs.values()].some(marked);

  const rows = (d: Dir, depth: number): React.ReactNode[] => [
    ...[...d.dirs.values()]
      .sort((a, b) => a.name.localeCompare(b.name))
      .flatMap((sub) => {
        const open = !folded.has(sub.path);
        const w = words.get(sub.path);
        return [
          <button
            key={`d:${sub.path}`}
            type="button"
            onClick={() =>
              setFolded((x) =>
                x.has(sub.path)
                  ? new Set([...x].filter((p) => p !== sub.path))
                  : new Set([...x, sub.path]),
              )
            }
            className="anim-arrive flex h-7 w-full items-center gap-1.5 pr-3 text-left text-ui hover:bg-accent/50"
            style={{ paddingLeft: 8 + depth * 14 }}
          >
            <ChevronRight
              className={cn(
                "size-3 shrink-0 text-muted-foreground transition-transform",
                open && "rotate-90",
              )}
            />
            {w?.stack && hasLogo(w.stack) ? (
              <StackLogo stack={w.stack} size={14} />
            ) : (
              <Folder className="size-3.5 shrink-0 text-trait" />
            )}
            <span
              className={cn(
                "shrink-0 truncate",
                marked(sub) && "text-etat-succes-texte",
              )}
            >
              {sub.name}
            </span>
            {w?.note && (
              <span className="min-w-0 flex-1 truncate text-note text-muted-foreground">
                {w.note}
              </span>
            )}
          </button>,
          ...(open ? rows(sub, depth + 1) : []),
        ];
      }),
    ...d.files
      .slice()
      .sort((a, b) => a.path.localeCompare(b.path))
      .map((f) => {
        const name = f.path.split("/").pop() ?? f.path;
        const fresh = now - f.changedAt < 6000;
        return (
          <div
            key={`f:${f.path}`}
            className={cn(
              "anim-arrive flex h-7 items-center gap-1.5 pr-3 text-ui transition-colors duration-1000",
              fresh && "bg-etat-actif/15",
            )}
            style={{ paddingLeft: 8 + depth * 14 + 15 }}
            title={f.path}
          >
            <FileText className="size-3.5 shrink-0 text-trait" />
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                f.mark === "U" && "text-etat-succes-texte",
                f.mark === "M" && "text-etat-attention-texte",
              )}
            >
              {name}
            </span>
            {f.mark && (
              <span
                className={cn(
                  "shrink-0 font-mono text-note",
                  f.mark === "U"
                    ? "text-etat-succes-texte"
                    : "text-etat-attention-texte",
                )}
              >
                {f.mark}
              </span>
            )}
          </div>
        );
      }),
  ];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-note">
        <span className="font-medium text-foreground">
          {t("setupView.files")}
        </span>
        <span className="font-mono text-muted-foreground tabular-nums">
          {t("setupView.filesCount", { count: files.length })}
        </span>
        {toCommit > 0 && (
          <span className="text-etat-succes-texte">
            {t("setupView.toCommit", { count: toCommit })}
          </span>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto py-1.5">
        {files.length === 0 ? (
          <p className="px-4 py-2 text-ui text-muted-foreground">
            {t("setupView.emptyFolder")}
          </p>
        ) : (
          rows(root, 0)
        )}
      </div>
    </div>
  );
}
