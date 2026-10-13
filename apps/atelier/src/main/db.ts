import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Inventory, ScopeKind } from '../shared/types.js'
import type {
  ProjectRow,
  TicketRow,
  TicketInput,
} from '../shared/entities.js'
import { accountSlug, isFigmaLink, nameFromLink, type FigmaAccount, type FigmaFile } from '../shared/figma.js'
import { isSetupStep, type ScopeChoice, type SetupState, type SetupStep } from '../shared/setup.js'
import type { WorkflowChoice } from '../shared/workflows.js'
import { viewAsSentence, withAddress } from '../shared/demo.js'
import type { CreationMode, CreationRow, Decision } from '../shared/creation.js'
import type { CreationStepRow, CreationTodoRow, PlanStep, Todo } from '../shared/creationPlan.js'

/**
 * What the database keeps: what the app OBSERVES, and since 2026-10-07 what it
 * OWNS — a ticket's life before it reaches GitHub.
 *
 * What it does not keep: what the world already owns — the MCP config in the
 * repos, the secrets in the keychain, and a ticket's content, which lives in
 * its file. The database holds identity and state; the text is on disk,
 * where an agent writes it with its own tools.
 */
let db: DatabaseSync | null = null

/**
 * The schema moves forward in numbered steps, and SQLite remembers where it is
 * in `pragma user_version`. Each step runs only once, in a transaction: a
 * half-migrated database does not exist.
 *
 * To add a column tomorrow: one more step at the end of the list. Never
 * modify a step already shipped — the databases that ran it will not run it
 * again.
 */
const STEPS: { name: string; run: (d: DatabaseSync) => void }[] = [
  {
    // ⚠ This step is SHIPPED. Its SQL describes what existing databases
    // contain, in French as it was then. Changing it would make a database
    // installed yesterday diverge from one installed tomorrow. Step 3 translates.
    name: 'le socle — relevés, réglages, projets, tickets',
    run: (d) => {
      d.exec(`
        create table if not exists releve (
          id        integer primary key,
          fait_le   text    not null,
          projets   integer not null,
          serveurs  integer not null,
          en_clair  integer not null
        );

        create table if not exists releve_serveur (
          releve_id integer not null references releve(id) on delete cascade,
          projet    text    not null,
          chemin    text    not null,
          serveur   text    not null,
          scope    text    not null,
          committed   integer,
          secret    text    not null
        );

        create index if not exists idx_releve_serveur on releve_serveur(releve_id);

        create table if not exists reglage (
          cle    text primary key,
          valeur text not null
        );

        create table if not exists projet (
          chemin    text primary key,
          slug      text not null,
          nom       text not null,
          ajoute_le text not null
        );

        create table if not exists ticket (
          id      text primary key,
          projet  text not null,
          slug    text not null,
          type    text not null,
          titre   text not null default '',
          etat    text not null default 'brouillon',
          cree_le text not null,
          maj_le  text not null
        );
      `)
    },
  },
  {
    name: "l'identifiant de session, gardé sur le ticket",
    run: (d) => addColumn(d, 'ticket', 'session', "text not null default ''"),
  },
  {
    // The code moved to English; the schema follows, without losing a row.
    name: "le schéma passe à l'anglais",
    run: (d) => {
      renameTable(d, 'releve', 'survey')
      renameColumns(d, 'survey', {
        fait_le: 'made_at',
        projets: 'projects',
        serveurs: 'servers',
        en_clair: 'exposed',
      })

      renameTable(d, 'releve_serveur', 'survey_server')
      renameColumns(d, 'survey_server', {
        releve_id: 'survey_id',
        projet: 'project',
        chemin: 'path',
        serveur: 'server',
        scope: 'scope',
        committed: 'committed',
      })
      d.exec('drop index if exists idx_releve_serveur')
      d.exec('create index if not exists idx_survey_server on survey_server(survey_id)')

      renameTable(d, 'reglage', 'setting')
      renameColumns(d, 'setting', { cle: 'key', valeur: 'value' })

      renameTable(d, 'projet', 'project')
      renameColumns(d, 'project', { chemin: 'path', nom: 'name', ajoute_le: 'added_at' })

      renameColumns(d, 'ticket', {
        projet: 'project',
        titre: 'title',
        etat: 'state',
        cree_le: 'created_at',
        maj_le: 'updated_at',
      })
      d.exec("update ticket set state = 'draft'   where state = 'brouillon'")
      d.exec("update ticket set state = 'writing' where state = 'redaction'")
      d.exec("update ticket set state = 'ready'   where state = 'pret'")
    },
  },
  {
    // The two state axes, decided on 2026-10-07: the technical PHASE is
    // stored here, the board column is derived from it. A stored state can
    // lie; a state derived from a fact cannot.
    name: 'la phase du ticket, et ses attaches sur GitHub',
    run: (d) => {
      renameColumns(d, 'ticket', { state: 'phase' })
      d.exec("update ticket set phase = 'capture' where phase in ('draft', 'writing')")
      d.exec("update ticket set phase = 'plan'    where phase = 'ready'")
      // What a ticket ends up carrying on GitHub. Empty until its PR.
      addColumn(d, 'ticket', 'issue', 'integer')
      addColumn(d, 'ticket', 'pr', 'integer')
      addColumn(d, 'ticket', 'branch', "text not null default ''")
    },
  },
  {
    name: 'les critères comptés sur le ticket',
    run: (d) => {
      addColumn(d, 'ticket', 'criteria_done', 'integer not null default 0')
      addColumn(d, 'ticket', 'criteria_total', 'integer not null default 0')
    },
  },
  {
    // One session per phase, because a resumed session cannot be re-instructed:
    // `systemPrompt.snapshot` replays its original role. Keeping them all
    // lets us reopen any phase, reread what was said, and later show what
    // each one cost.
    name: 'une session par phase, gardées toutes',
    run: (d) => {
      d.exec(`
        create table if not exists session (
          id         text primary key,
          ticket     text not null references ticket(id) on delete cascade,
          phase      text not null,
          started_at text not null,
          ended_at   text
        );
        create index if not exists idx_session_ticket on session(ticket, started_at);
      `)
      // The session already attached to the ticket was the normalization one.
      d.exec(`
        insert or ignore into session (id, ticket, phase, started_at)
        select session, id, 'capture', created_at from ticket where session <> ''
      `)
    },
  },
  {
    // The phases take Theo's words: normalization, plan, implementation,
    // review.
    name: 'les phases prennent leurs noms',
    run: (d) => {
      d.exec("update ticket set phase = 'normalize' where phase = 'capture'")
      d.exec("update ticket set phase = 'implement' where phase = 'build'")
      d.exec("update session set phase = 'normalize' where phase = 'capture'")
      d.exec("update session set phase = 'implement' where phase = 'build'")
    },
  },
  {
    name: "le worktree d'un ticket",
    run: (d) => {
      // A ticket's isolated worktree, created when it moves to plan. Empty
      // until it exists: the ticket then works in the repo itself.
      addColumn(d, 'ticket', 'worktree', "text not null default ''")
    },
  },
  {
    name: 'le contenu du ticket passe en base',
    run: (d) => {
      // The ticket and the plan were Markdown files, so the agent could write
      // them with its native tools. They move to the database, and the agent
      // reaches them through our own MCP server: an amendment stops being an
      // instruction we hope is followed and becomes an operation the server enforces.
      addColumn(d, 'ticket', 'body', "text not null default ''")
      addColumn(d, 'ticket', 'plan', "text not null default ''")
      // What was added AFTERWARDS, and by whom. The original body is never
      // rewritten: that is what lets us reread a ticket and tell what was
      // specified from what was caught along the way.
      d.exec(`
        create table if not exists amendment (
          id       integer primary key autoincrement,
          ticket   text not null references ticket(id) on delete cascade,
          cible    text not null,
          phase    text not null,
          session  text not null default '',
          texte    text not null,
          ecrit_le text not null
        );
      `)
    },
  },
  {
    name: 'un ticket est validé, ou encore en fabrication',
    run: (d) => {
      // "Being made" cannot be derived from the phase: a validated ticket can
      // GO BACK to normalization to be rewritten, and it must stay on the
      // board. What sets it apart is having been validated once.
      // Earlier tickets already exist: they are validated.
      addColumn(d, 'ticket', 'valide', 'integer not null default 1')
    },
  },
  {
    name: "le dossier de travail d'une session",
    run: (d) => {
      // Claude stores a session UNDER THE DIRECTORY it ran in. Normalization
      // starts before the worktree exists, so in the repo; resuming it from
      // the worktree would not find it. So we keep its directory with it.
      addColumn(d, 'session', 'cwd', "text not null default ''")
    },
  },
  {
    name: 'la demande d\'origine, gardée pour plus tard',
    run: (d) => {
      // A request is captured when it arrives and normalized when there is
      // time. It waits here until a session takes it.
      addColumn(d, 'ticket', 'demande', "text not null default ''")
    },
  },
  {
    name: 'le calibre du ticket',
    run: (d) => {
      // The size of the request, decided at normalization and ANNOUNCED to
      // the user. Without it, a misplaced `null` and a redesign go through the
      // same four phases, and the plan of a one-line ticket costs a whole
      // context window to say "change this line".
      // Empty until a session sets it: earlier tickets have no size, and we
      // do not invent one for them.
      addColumn(d, 'ticket', 'calibre', "text not null default ''")
    },
  },
  {
    name: 'les aperçus web d\'un ticket',
    run: (d) => {
      // An agent that starts a local server has no way to show it to us: it
      // writes "it's on http://localhost:8080" in a terminal and someone has to
      // open a browser next to it. One row here, and it becomes a tab next to
      // the ticket and the plan.
      d.exec(`
        create table if not exists apercu (
          id        integer primary key autoincrement,
          ticket    text not null references ticket(id) on delete cascade,
          url       text not null,
          titre     text not null default '',
          phase     text not null default '',
          ouvert_le text not null
        );
      `)
    },
  },
  {
    name: 'les états du tableau disent ce qui peut suivre',
    run: (d) => {
      // "Normalization" named work in progress; looking at a column, you could
      // not tell whether its tickets were working or waiting. "Ready to plan"
      // leaves no doubt. And "done" becomes "ready to ship", which is the
      // truth: the code is written and reviewed, it is not with people yet.
      d.exec("update ticket set phase = 'brut' where phase = 'normalize'")
      d.exec("update ticket set phase = 'deploy' where phase = 'done'")
      d.exec("update session set phase = 'brut' where phase = 'normalize'")
      d.exec("update session set phase = 'deploy' where phase = 'done'")
      d.exec("update amendment set phase = 'brut' where phase = 'normalize'")
      // The size picked the path: a "small" ticket skipped the breakdown.
      // Everyone has a plan now, and implementation runs in one go whatever
      // the size. The column stays, emptied of meaning.
      d.exec("update ticket set calibre = ''")
    },
  },
  {
    name: 'le workflow qui porte le ticket',
    run: (d) => {
      // The name of the workflow sheet launched on the ticket (decision 011).
      // Null until someone launches it: an earlier ticket, or one still to do,
      // has no workflow, and we do not invent one for it.
      addColumn(d, 'ticket', 'workflow', 'text')
    },
  },
  {
    name: 'la mise au propre, puis le workflow',
    run: (d) => {
      // The flow now has only two stages: cleanup ("brut"), then the sheet's
      // workflow. The phases the atelier imposed afterwards — plan,
      // implementation, review, release — all go back to "ready": once
      // cleaned up, the ticket waits for its workflow. Those phases' sessions
      // stay in the database, as history.
      d.exec("update ticket set phase = 'pret' where phase <> 'brut'")
    },
  },
  {
    name: 'les documents du workflow, gardés en base, toutes versions',
    run: (d) => {
      // What the atelier keeps of a ticket — its plan, its journal, its spec —
      // lived as a copy on disk, a single version. It lives here, one row per
      // version: we want to see the plan evolve, and a database moves more
      // easily than a directory. The path is relative to the worktree: the
      // same file keeps the same name from one worktree to the next.
      d.exec(`
        create table if not exists document (
          id        integer primary key autoincrement,
          ticket    text not null,
          chemin    text not null,
          type      text not null,
          contenu   text not null,
          empreinte text not null,
          ecrit_le  text not null
        );
        create index if not exists idx_document on document(ticket, chemin, ecrit_le);
      `)
    },
  },
  {
    name: 'un numéro court par ticket, séquentiel par projet',
    run: (d) => {
      // A ticket's short id ("BAS-12"), like ENG-123 in Linear: you say it,
      // type it in ⌘K, find it in a branch. The prefix is derived from the
      // project name on display; only the number is stored, and it never
      // changes. Existing tickets are numbered in creation order, project by
      // project.
      addColumn(d, 'ticket', 'numero', 'integer')
      d.exec(`
        update ticket set numero = (
          select count(*) from ticket t2
          where t2.project = ticket.project
            and (t2.created_at < ticket.created_at
                 or (t2.created_at = ticket.created_at and t2.id <= ticket.id))
        ) where numero is null
      `)
    },
  },
  {
    name: 'la fiche projet, et la démo avec ses preuves',
    run: (d) => {
      // A project's sheet (decision 012): what the AI must know to launch it,
      // sign in, verify it and not break it. A single fixed field, `voir`,
      // because the atelier opens the matching panel; the rest is free text
      // (decision 014). No secrets: it says where to find them.
      d.exec(`
        create table if not exists fiche_projet (
          projet     text primary key,
          voir       text not null default '',
          lancer     text not null default '',
          url        text not null default '',
          entrer     text not null default '',
          verifier   text not null default '',
          jamais     text not null default '',
          essai      text not null default '',
          essayee_le text,
          maj_le     text not null
        );
      `)
      // One demo per attempt (decision 015). The queue lives here: it survives
      // an atelier restart.
      d.exec(`
        create table if not exists demo (
          id         integer primary key autoincrement,
          ticket     text not null,
          tentative  integer not null,
          etat       text not null default 'en_file',
          priorite   integer not null default 0,
          en_file_le text not null,
          debut      text,
          fin        text,
          session    text not null default '',
          raison     text not null default '',
          retour     text not null default '',
          plan_le    text
        );
        create index if not exists idx_demo on demo(ticket, id);
        create table if not exists demo_etape (
          id             integer primary key autoincrement,
          demo           integer not null references demo(id) on delete cascade,
          n              integer not null,
          action         text not null,
          attendu        text not null,
          statut         text not null default 'a_faire',
          note           text not null default '',
          fin            text,
          capture        blob,
          capture_chemin text not null default ''
        );
        create index if not exists idx_demo_etape on demo_etape(demo, n);
      `)
      // The demo starts on its own for workflows launched from here on.
      // Earlier ones do not get one forced on them at restart: it is launched
      // by hand ("Lancer la démo maintenant").
      d.prepare("insert or ignore into setting (key, value) values ('demo_depuis', ?)").run(
        new Date().toISOString(),
      )
    },
  },
  {
    name: 'les fichiers Figma d’un projet, et le lien Figma d’un ticket',
    run: (d) => {
      // A fixed field, because the atelier uses it itself: it opens the Figma
      // tab on it (decision 014). They live with the project sheet; a project
      // has as many as it needs.
      d.exec(`
        create table if not exists fiche_figma (
          id        integer primary key autoincrement,
          projet    text not null,
          nom       text not null,
          lien      text not null,
          ajoute_le text not null
        );
        create index if not exists idx_fiche_figma on fiche_figma(projet, id);
      `)
      // A ticket's exact screen (the feature's frame): the Figma tab opens on
      // it, and the agent knows which design to follow.
      addColumn(d, 'ticket', 'figma', "text not null default ''")
    },
  },
  {
    // A ticket's PR (decision 015): its number goes in `pr`, set up by the
    // first migration; its link and its last state read from GitHub go here.
    // A ticket with a PR leaves the board, into the "Livrés" group.
    name: 'le lien et l’état de la PR d’un ticket',
    run: (d) => {
      addColumn(d, 'ticket', 'pr_url', "text not null default ''")
      addColumn(d, 'ticket', 'pr_etat', "text not null default ''")
    },
  },
  {
    // "Never touch" becomes "Guardrails": what no agent does, the releasing
    // one included. The old name suggested a list of files, and contradicted
    // the release. What is written is kept.
    name: 'les garde-fous de la fiche projet',
    run: (d) => renameColumns(d, 'fiche_projet', { jamais: 'garde_fous' }),
  },
  {
    // The image chosen for a project. Without it, the atelier takes the app
    // icon from the repo (main/projectIcon.ts): nothing to store.
    name: 'l’image d’un projet',
    run: (d) =>
      d.exec(`
        create table if not exists projet_icone (
          projet text primary key,
          image  blob not null,
          type   text not null,
          maj_le text not null
        );
      `),
  },
  {
    // How this project goes to production, in free text like the rest of the
    // sheet: each project defines what a release is, the atelier imposes no
    // rule (decisions in .scratch/livraison).
    name: 'le champ Livraison de la fiche projet',
    run: (d) => addColumn(d, 'fiche_projet', 'livraison', "text not null default ''"),
  },
  {
    // A PR's CI state, read along with its state: "À livrer" says whether it
    // can go (a red CI blocks the release).
    name: 'la CI de la PR d’un ticket',
    run: (d) => addColumn(d, 'ticket', 'pr_ci', "text not null default ''"),
  },
  {
    // Nothing changes in a sheet without Theo's approval, and what changes is
    // kept: a field, the before, the after, who proposed it and why. Going
    // back is one more row, never a rewrite of these.
    name: 'l’historique de la fiche projet',
    run: (d) =>
      d.exec(`
        create table if not exists fiche_historique (
          id       integer primary key autoincrement,
          projet   text not null,
          champ    text not null,
          avant    text not null,
          apres    text not null,
          source   text not null,
          ticket   text not null default '',
          pourquoi text not null default '',
          le       text not null
        );
        create index if not exists idx_fiche_historique on fiche_historique(projet, id);
      `),
  },
  {
    // A release: a batch of a project's tickets, put in production together by
    // a fresh session that follows the sheet's Release field. "Waiting on you"
    // is read from its questions; here, running, done or failed.
    name: 'les livraisons',
    run: (d) =>
      d.exec(`
        create table if not exists livraison (
          id      integer primary key autoincrement,
          projet  text not null,
          etat    text not null default 'en_cours',
          version text not null default '',
          session text not null default '',
          dossier text not null default '',
          raison  text not null default '',
          cree_le text not null,
          fini_le text
        );
        create table if not exists livraison_ticket (
          livraison integer not null references livraison(id) on delete cascade,
          ticket    text not null,
          primary key (livraison, ticket)
        );
      `),
  },
  {
    // The code moves to English (.scratch/anglais/dictionnaire.md): tables,
    // columns and stored values follow, data kept. The steps above keep their
    // French names on purpose: they replay on a fresh database, before this one.
    name: 'english names for tables, columns and values',
    run: (d) => {
      renameColumns(d, 'ticket', { valide: 'valid', demande: 'request', calibre: 'calibrated', numero: 'number', pr_etat: 'pr_state' })
      d.exec(`
        update ticket set phase = 'raw' where phase = 'brut';
        update ticket set phase = 'ready' where phase <> 'raw';
        update ticket set pr_ci = case pr_ci when 'verte' then 'green' when 'rouge' then 'red' when 'en_cours' then 'running' else pr_ci end;
        update session set phase = 'cleanup' where phase = 'brut';
      `)
      renameColumns(d, 'demo', {
        tentative: 'attempt', etat: 'state', priorite: 'priority', en_file_le: 'queued_at',
        debut: 'started_at', fin: 'ended_at', raison: 'reason', retour: 'feedback', plan_le: 'planned_at',
      })
      d.exec(`update demo set state = case state
        when 'en_file' then 'queued' when 'en_cours' then 'running' when 'passee' then 'passed'
        when 'echec' then 'failed' when 'bloquee' then 'blocked' when 'annulee' then 'cancelled' else state end`)
      renameTable(d, 'demo_etape', 'demo_step')
      renameColumns(d, 'demo_step', {
        attendu: 'expected', statut: 'status', fin: 'ended_at', capture: 'screenshot', capture_chemin: 'screenshot_path',
      })
      d.exec(`update demo_step set status = case status
        when 'a_faire' then 'todo' when 'echec' then 'failed' when 'bloque' then 'blocked' else status end`)
      d.exec('drop index if exists idx_demo_etape; create index if not exists idx_demo_step on demo_step(demo, n);')
      renameTable(d, 'fiche_projet', 'project_sheet')
      renameColumns(d, 'project_sheet', {
        projet: 'project', voir: 'view', lancer: 'launch', entrer: 'sign_in', verifier: 'verify',
        garde_fous: 'guardrails', essai: 'trial', essayee_le: 'tried_at', maj_le: 'updated_at', livraison: 'release_process',
      })
      d.exec(`update project_sheet set view = case view
        when 'simulateur-ios' then 'ios-simulator' when 'emulateur-android' then 'android-emulator'
        when 'navigateur' then 'browser' when 'aucun' then 'none' else view end`)
      renameTable(d, 'fiche_historique', 'sheet_history')
      renameColumns(d, 'sheet_history', {
        projet: 'project', champ: 'field', avant: 'value_before', apres: 'value_after', pourquoi: 'reason', le: 'at',
      })
      d.exec(`update sheet_history set field = case field
        when 'voir' then 'view' when 'lancer' then 'launch' when 'entrer' then 'sign_in' when 'verifier' then 'verify'
        when 'garde_fous' then 'guardrails' when 'livraison' then 'release_process' else field end;
        update sheet_history set source = 'release' where source = 'livraison';
        update sheet_history set source = 'cleanup' where source = 'brut';`)
      d.exec('drop index if exists idx_fiche_historique; create index if not exists idx_sheet_history on sheet_history(project, id);')
      renameTable(d, 'fiche_figma', 'figma_file')
      renameColumns(d, 'figma_file', { projet: 'project', nom: 'name', lien: 'link', ajoute_le: 'added_at' })
      d.exec('drop index if exists idx_fiche_figma; create index if not exists idx_figma_file on figma_file(project, id);')
      renameTable(d, 'projet_icone', 'project_icon')
      renameColumns(d, 'project_icon', { projet: 'project', maj_le: 'updated_at' })
      renameTable(d, 'apercu', 'preview')
      renameColumns(d, 'preview', { titre: 'title', ouvert_le: 'opened_at' })
      renameColumns(d, 'document', { chemin: 'path', contenu: 'content', empreinte: 'hash', ecrit_le: 'written_at' })
      renameColumns(d, 'amendment', { cible: 'target', texte: 'text', ecrit_le: 'written_at' })
      // « release » is an SQLite keyword: the tables are plural.
      renameTable(d, 'livraison', 'releases')
      renameColumns(d, 'releases', {
        projet: 'project', etat: 'state', dossier: 'worktree', raison: 'reason', cree_le: 'created_at', fini_le: 'ended_at',
      })
      d.exec(`update releases set state = case state
        when 'en_cours' then 'running' when 'faite' then 'done' when 'echouee' then 'failed' else state end`)
      renameTable(d, 'livraison_ticket', 'release_tickets')
      renameColumns(d, 'release_tickets', { livraison: 'release_id' })
      d.exec(`
        update or replace setting set key = 'demo_since' where key = 'demo_depuis';
        update or replace setting set key = 'editor' where key = 'editeur';
        update or replace setting set key = 'graft' where key = 'greffe';
      `)
    },
  },
  {
    name: 'english stored values: demo feedback, document type, mcp survey',
    run: (d) =>
      d.exec(`
        update demo set feedback = case feedback when 'envoye' then 'sent' when 'repris' then 'resumed' else feedback end;
        update document set type = 'other' where type = 'autre';
        update survey_server set secret = case secret when 'aucun' then 'none' when 'en-dur' then 'inline' else secret end;
        update survey_server set scope = 'local' where scope = 'locale';
      `),
  },
  {
    // « Voir » becomes a list (decision 012, 2026-10-11): an old single value
    // becomes a one-item list, in the sheet and in its history.
    name: 'project sheet view as a list',
    run: (d) =>
      d.exec(`
        update project_sheet set view = case when trim(coalesce(view, '')) = '' then '[]' else json_array(view) end
          where coalesce(view, '') not like '[%';
        update sheet_history set
          value_before = case when trim(value_before) = '' then '[]' when value_before like '[%' then value_before else json_array(value_before) end,
          value_after = case when trim(value_after) = '' then '[]' when value_after like '[%' then value_after else json_array(value_after) end
          where field = 'view';
      `),
  },
  {
    // The set-up tunnel (.scratch/onboarding-tickets/issues/03). A project
    // created by the tunnel has a row in project_setup; a project imported
    // before has none, and is left alone.
    name: 'project set-up: step reached, choices on sub-projects',
    run: (d) =>
      d.exec(`
        create table if not exists project_setup (
          project     text primary key,
          step        text not null,
          finished_at text,
          updated_at  text not null
        );
        create table if not exists project_scope (
          project    text    not null,
          path       text    not null,
          kept       integer not null,
          kind       text    not null,
          added      integer not null default 0,
          primary key (project, path)
        );
      `),
  },
  {
    // « Les connexions » became « Les serveurs MCP » (ticket 07): a tunnel
    // left on that step reopens on its new name.
    name: 'set-up step connections renamed mcp',
    run: (d) => d.exec(`update project_setup set step = 'mcp' where step = 'connections'`),
  },
  {
    // « Les outils de l'IA » became « Les workflows » (Theo, 2026-10-11): a
    // tunnel left on that step reopens on its new name.
    name: 'set-up step tools renamed workflows',
    run: (d) => d.exec(`update project_setup set step = 'workflows' where step = 'tools'`),
  },
  {
    // « Les workflows » (.scratch/onboarding-tickets/issues/05): the sheets
    // checked on a project, and its default. No row: every sheet, the first
    // by default — a project from before keeps working as it did.
    name: 'project workflows: checked sheets and the default',
    run: (d) =>
      d.exec(`
        create table if not exists project_workflow (
          project    text    not null,
          name       text    not null,
          by_default integer not null default 0,
          primary key (project, name)
        );
      `),
  },
  {
    // The sheet in free-text parts (.scratch/onboarding-tickets/issues/13):
    // « Voir » loses its fixed value and becomes a sentence, the address
    // joins « Lancer ». The history is kept, its « Voir » values made text so
    // that « Revenir avant » writes text back.
    name: 'project sheet in free-text parts: view as a sentence, address in launch',
    run: (d) => {
      const sheets = d.prepare('select project, view, launch, url from project_sheet').all() as {
        project: string
        view: string
        launch: string
        url: string
      }[]
      const update = d.prepare("update project_sheet set view = ?, launch = ?, url = '' where project = ?")
      for (const f of sheets) update.run(viewAsSentence(f.view), withAddress(f.launch, f.url), f.project)
      const rows = d.prepare("select id, value_before, value_after from sheet_history where field = 'view'").all() as {
        id: number
        value_before: string
        value_after: string
      }[]
      const updateRow = d.prepare('update sheet_history set value_before = ?, value_after = ? where id = ?')
      for (const r of rows) updateRow.run(viewAsSentence(r.value_before), viewAsSentence(r.value_after), r.id)
    },
  },
  {
    // Creating a project with the AI (.scratch/onboarding-tickets/issues/15):
    // the draft a creation session writes, one row per decision with its why
    // and its state (shared/creation.ts). One draft open at a time.
    name: 'project creation draft: decisions and their state',
    run: (d) =>
      d.exec(`
        create table if not exists creation (
          id         integer primary key autoincrement,
          state      text not null default 'open',
          session    text not null default '',
          folder     text not null default '',
          created_at text not null,
          updated_at text not null
        );
        create table if not exists creation_decision (
          creation   integer not null,
          key        text    not null,
          label      text    not null default '',
          value      text    not null default '',
          why        text    not null default '',
          state      text    not null default 'proposed',
          by         text    not null default 'ai',
          position   integer not null default 0,
          data       text    not null default '',
          updated_at text    not null,
          primary key (creation, key)
        );
      `),
  },
  {
    // Creating the project for real (.scratch/onboarding-tickets/issues/16):
    // each step of the run with its state and exit code, the boxes left to
    // you, and each decision's proof once it exists.
    name: 'project creation run: steps, boxes and proofs',
    run: (d) =>
      d.exec(`
        alter table creation add column project text not null default '';
        alter table creation add column github integer not null default 1;
        alter table creation_decision add column proof text not null default '';
        create table if not exists creation_step (
          creation   integer not null,
          position   integer not null,
          spec       text    not null,
          state      text    not null default 'todo',
          code       integer,
          output     text    not null default '',
          started_at text,
          ended_at   text,
          primary key (creation, position)
        );
        create table if not exists creation_todo (
          creation integer not null,
          id       text    not null,
          label    text    not null,
          command  text    not null default '',
          done     integer not null default 0,
          position integer not null default 0,
          primary key (creation, id)
        );
      `),
  },
  {
    // Importing a project with the AI (.scratch/onboarding-tickets/issues/17):
    // the same draft, from a folder. A draft already there was a creation.
    name: 'creation draft: import mode and its folder',
    run: (d) => {
      const present = columnNames(d, 'creation')
      if (!present.includes('mode')) d.exec("alter table creation add column mode text not null default 'create'")
      if (!present.includes('project')) d.exec("alter table creation add column project text not null default ''")
    },
  },
  {
    // Figma, display and MCP access (.scratch/onboarding-tickets/issues/18):
    // several accounts, each with its web connection and its token, ENCRYPTED
    // by the main process (figmaAccounts.ts) — the clear token is never stored.
    // A link made before keeps no account (null): it goes to the first one.
    // The screen Theo looks at in a ticket's Figma tab, for the agent.
    name: 'figma accounts: display and MCP access, a link keeps its account',
    run: (d) => {
      d.exec(`
        create table if not exists figma_account (
          id               integer primary key autoincrement,
          name             text not null,
          slug             text not null unique,
          token            text not null default '',
          token_handle     text not null default '',
          token_added_at   text not null default '',
          token_expires_at text not null default '',
          token_state      text not null default '',
          created_at       text not null
        );
        create table if not exists figma_view (
          ticket     text primary key,
          link       text not null,
          file_key   text not null,
          node_id    text not null default '',
          account    integer,
          updated_at text not null
        );
      `)
      addColumn(d, 'figma_file', 'account', 'integer')
    },
  },
  {
    // The route (chain.yaml): each step ends with a verdict, which Jarvis reads
    // to launch the next one. Jarvis records its own checks here too (`verify`).
    name: 'verdict: what each step of the route handed back',
    run: (d) =>
      d.exec(`
        create table if not exists verdict (
          id       integer primary key autoincrement,
          ticket   text not null,
          session  text not null default '',
          step     text not null,
          verdict  text not null,
          note     text not null default '',
          at       text not null,
          handled  integer not null default 0
        );
        create index if not exists verdict_ticket on verdict(ticket);
      `),
  },
  {
    // Secrets (« Les secrets d'un projet »): per project or for the studio,
    // encrypted like the Figma tokens; a studio secret reaches a project only
    // once linked to it. A session asks for one through a request the screen answers.
    name: 'secret, secret_link, secret_request',
    run: (d) =>
      d.exec(`
        create table if not exists secret (
          id          integer primary key autoincrement,
          scope       text not null,
          project     text not null default '',
          name        text not null,
          value       blob not null,
          fingerprint text not null default '',
          updated_at  text not null,
          unique (scope, project, name)
        );
        create table if not exists secret_link (
          project text not null,
          name    text not null,
          primary key (project, name)
        );
        create table if not exists secret_request (
          id           integer primary key autoincrement,
          project      text not null,
          folder       text not null default '',
          session      text not null default '',
          name         text not null,
          why          text not null default '',
          created_at   text not null,
          answered_at  text,
          answer       text not null default ''
        );
      `),
  },
  {
    name: 'secret_leak',
    run: (d) =>
      d.exec(`
        create table if not exists secret_leak (
          scope    text not null,
          project  text not null default '',
          name     text not null,
          session  text not null,
          found_at text not null,
          primary key (scope, project, name, session)
        );
      `),
  },
  {
    name: 'discussion',
    run: (d) =>
      d.exec(`
        create table if not exists discussion (
          session    text primary key,
          project    text not null,
          created_at text not null
        );
      `),
  },
  {
    name: 'demo: its summary — why, and what the person has to do',
    run: (d) => {
      // A blocked demo told its reason six times, once per step, and never what
      // to do about it. The session sums it up once, at the end.
      addColumn(d, 'demo', 'summary', "text not null default ''")
      addColumn(d, 'demo', 'todo', "text not null default '[]'")
    },
  },
  {
    name: 'demo: the answer that opened an attempt',
    run: (d) => {
      // You answer what the demo saw; the next attempt resumes its conversation
      // with your answer, and keeps it to show above its steps.
      addColumn(d, 'demo', 'reply', "text not null default ''")
    },
  },
  {
    name: 'demo: where an attempt comes from',
    run: (d) => {
      // « Tentative 2 » said nothing of why there was a second one.
      addColumn(d, 'demo', 'origin', "text not null default ''")
    },
  },
  {
    name: 'ticket: carried by the jarvis:ticket skill, and the state it declares',
    run: (d) => {
      // A ticket the session carries itself (the jarvis:ticket skill) instead of
      // chain.yaml: `driver` says so, `life_*` is what it last declared with
      // ticket_state — the board reads it instead of computing it.
      addColumn(d, 'ticket', 'driver', "text not null default ''")
      addColumn(d, 'ticket', 'life_state', "text not null default ''")
      addColumn(d, 'ticket', 'life_note', "text not null default ''")
      addColumn(d, 'ticket', 'life_parts', "text not null default ''")
      addColumn(d, 'ticket', 'life_at', 'text')
      // A value the session created (a test account's password): the MCP server
      // can't encrypt, Jarvis takes it from here within the second and deletes it.
      d.exec(`
        create table if not exists secret_pending (
          id      integer primary key autoincrement,
          scope   text not null,
          project text not null,
          name    text not null,
          value   text not null,
          at      text not null
        );
      `)
    },
  },
]

/** Each step's name, in order: a test replays a step by its name. */
export const STEP_NAMES = STEPS.map((s) => s.name)

const tableNames = (d: DatabaseSync): string[] =>
  (d.prepare("select name from sqlite_master where type='table'").all() as { name: string }[]).map(
    (t) => t.name,
  )

const columnNames = (d: DatabaseSync, table: string): string[] =>
  (d.prepare(`pragma table_info(${table})`).all() as { name: string }[]).map((c) => c.name)

/** Rename a table if it still has the old name. */
function renameTable(d: DatabaseSync, from: string, to: string): void {
  const present = tableNames(d)
  if (!present.includes(from) || present.includes(to)) return
  d.exec(`alter table ${from} rename to ${to}`)
}

/** Rename columns, skipping those already renamed. */
function renameColumns(d: DatabaseSync, table: string, pairs: Record<string, string>): void {
  if (!tableNames(d).includes(table)) return
  const present = columnNames(d, table)
  for (const [from, to] of Object.entries(pairs))
    if (present.includes(from) && !present.includes(to))
      d.exec(`alter table ${table} rename column ${from} to ${to}`)
}

/** Add a column if it is missing. Checked, not attempted then caught. */
function addColumn(d: DatabaseSync, table: string, column: string, type: string): void {
  const existing = d.prepare(`pragma table_info(${table})`).all() as { name: string }[]
  if (existing.some((c) => c.name === column)) return
  d.exec(`alter table ${table} add column ${column} ${type}`)
}

/** Run the steps not yet applied; `upTo` stops before a step (tests rebuild an older base). */
export function migrate(d: DatabaseSync, upTo = STEPS.length): void {
  const [{ user_version: fromVersion }] = d.prepare('pragma user_version').all() as {
    user_version: number
  }[]
  for (let i = fromVersion; i < upTo; i += 1) {
    d.exec('begin')
    try {
      STEPS[i].run(d)
      d.exec(`pragma user_version = ${i + 1}`)
      d.exec('commit')
    } catch (e) {
      d.exec('rollback')
      throw new Error(`Migration ${i + 1} (${STEPS[i].name}) a échoué : ${(e as Error).message}`)
    }
  }
}

export function open(path: string): DatabaseSync {
  if (db) return db
  mkdirSync(dirname(path), { recursive: true })
  db = new DatabaseSync(path)
  db.exec('pragma journal_mode = wal')
  migrate(db)
  return db
}

const isExposed = (s: string): boolean => s === 'en-dur' || s === 'argv'

/** Store a survey and return what changed since the previous one. */
export function record(inv: Inventory): { before: number | null; after: number } {
  const d = open(dbPath())
  const servers = inv.projects.flatMap((p) => p.servers)
  const after = servers.filter((s) => isExposed(s.secret)).length

  const previous = d
    .prepare('select exposed from survey order by id desc limit 1')
    .get() as { exposed: number } | undefined

  const { lastInsertRowid } = d
    .prepare('insert into survey (made_at, projects, servers, exposed) values (?, ?, ?, ?)')
    .run(inv.surveyedAt, inv.projects.length, servers.length, after)

  const row = d.prepare(
    'insert into survey_server (survey_id, project, path, server, scope, committed, secret) values (?, ?, ?, ?, ?, ?, ?)',
  )
  for (const p of inv.projects)
    for (const s of p.servers)
      row.run(
        lastInsertRowid as number,
        p.name,
        p.path,
        s.name,
        s.scope,
        s.committed === null ? null : s.committed ? 1 : 0,
        s.secret,
      )

  return { before: previous?.exposed ?? null, after }
}

export function dbPath(): string {
  // set by the main process at startup (app.getPath('userData'))
  return process.env['ATELIER_BASE'] ?? join(process.cwd(), 'atelier.db')
}

export function declaredProjects(): Pick<ProjectRow, 'path' | 'slug' | 'name'>[] {
  return open(dbPath())
    .prepare('select path, slug, name from project order by name')
    .all() as Pick<ProjectRow, 'path' | 'slug' | 'name'>[]
}

export function declareProject(path: string, slug: string, name: string): void {
  open(dbPath())
    .prepare('insert or replace into project (path, slug, name, added_at) values (?, ?, ?, ?)')
    .run(path, slug, name, new Date().toISOString())
}

export function forgetProject(path: string): void {
  const d = open(dbPath())
  d.prepare('delete from project where path = ?').run(path)
  d.prepare('delete from project_setup where project = ?').run(path)
  d.prepare('delete from project_scope where project = ?').run(path)
  d.prepare('delete from project_workflow where project = ?').run(path)
}

/** Where a project's set-up stands; null for a project imported before the tunnel. */
export function setupOf(project: string): SetupState | null {
  const r = open(dbPath())
    .prepare('select step, finished_at from project_setup where project = ?')
    .get(project) as { step: string; finished_at: string | null } | undefined
  if (!r) return null
  return { step: isSetupStep(r.step) ? r.step : 'found', finished: r.finished_at !== null }
}

/** The step the tunnel reached: « Reprendre » reopens there. */
export function setSetupStep(project: string, step: SetupStep): void {
  open(dbPath())
    .prepare(
      `insert into project_setup (project, step, updated_at) values (?, ?, ?)
       on conflict(project) do update set step = excluded.step, updated_at = excluded.updated_at`,
    )
    .run(project, step, new Date().toISOString())
}

export function finishSetup(project: string): void {
  const now = new Date().toISOString()
  open(dbPath())
    .prepare('update project_setup set finished_at = coalesce(finished_at, ?), updated_at = ? where project = ?')
    .run(now, now, project)
}

/** What was decided at « Ce qu'on a trouvé ». */
export function scopeChoices(project: string): ScopeChoice[] {
  const rows = open(dbPath())
    .prepare('select path, kept, kind, added from project_scope where project = ? order by rowid')
    .all(project) as { path: string; kept: number; kind: string; added: number }[]
  return rows.map((r) => ({ path: r.path, kept: !!r.kept, kind: r.kind as ScopeKind, added: !!r.added }))
}

export function setScopeChoices(project: string, choices: ScopeChoice[]): void {
  const d = open(dbPath())
  d.exec('begin')
  try {
    d.prepare('delete from project_scope where project = ?').run(project)
    const row = d.prepare('insert or replace into project_scope (project, path, kept, kind, added) values (?, ?, ?, ?, ?)')
    for (const c of choices) row.run(project, c.path, c.kept ? 1 : 0, c.kind, c.added ? 1 : 0)
    d.exec('commit')
  } catch (e) {
    d.exec('rollback')
    throw e
  }
}

/** The workflows checked on a project, and its default; null if none was chosen. */
export function workflowChoice(project: string): WorkflowChoice | null {
  const rows = open(dbPath())
    .prepare('select name, by_default from project_workflow where project = ? order by rowid')
    .all(project) as { name: string; by_default: number }[]
  if (rows.length === 0) return null
  return { enabled: rows.map((r) => r.name), byDefault: rows.find((r) => r.by_default)?.name ?? rows[0].name }
}

export function setWorkflowChoice(project: string, choice: WorkflowChoice): void {
  const d = open(dbPath())
  d.exec('begin')
  try {
    d.prepare('delete from project_workflow where project = ?').run(project)
    const row = d.prepare('insert or replace into project_workflow (project, name, by_default) values (?, ?, ?)')
    for (const n of choice.enabled) row.run(project, n, n === choice.byDefault ? 1 : 0)
    d.exec('commit')
  } catch (e) {
    d.exec('rollback')
    throw e
  }
}

// ── Creating a project with the AI (ticket 15) ───────────────────────────

/**
 * The open draft of a departure — creating or importing —, made if there is
 * none: one at a time for each, found again when you come back.
 */
export function openCreation(mode: CreationMode = 'create'): CreationRow {
  const d = open(dbPath())
  // A creation being run, or created and not yet closed, stays on screen; an import, while open.
  const states = mode === 'create' ? "('open', 'creating', 'created')" : "('open')"
  const found = d.prepare(`select * from creation where state in ${states} and mode = ? order by id desc limit 1`).get(mode) as
    | CreationRow
    | undefined
  if (found) return found
  const now = new Date().toISOString()
  const { lastInsertRowid } = d
    .prepare("insert into creation (state, mode, session, folder, created_at, updated_at) values ('open', ?, '', '', ?, ?)")
    .run(mode, now, now)
  return d.prepare('select * from creation where id = ?').get(lastInsertRowid) as CreationRow
}

export function creation(id: number): CreationRow | null {
  return (open(dbPath()).prepare('select * from creation where id = ?').get(id) as CreationRow | undefined) ?? null
}

export function setCreationSession(id: number, session: string, folder: string): void {
  open(dbPath())
    .prepare('update creation set session = ?, folder = ?, updated_at = ? where id = ?')
    .run(session, folder, new Date().toISOString(), id)
}

export function abandonCreation(id: number): void {
  open(dbPath())
    .prepare("update creation set state = 'abandoned', updated_at = ? where id = ? and state = 'open'")
    .run(new Date().toISOString(), id)
}

/** The folder of the project being imported. */
export function setCreationProject(id: number, project: string): void {
  open(dbPath()).prepare('update creation set project = ?, updated_at = ? where id = ?').run(project, new Date().toISOString(), id)
}

/** The project is in Jarvis (or created): the draft is closed, its decisions stay. */
export function closeCreation(id: number): void {
  open(dbPath())
    .prepare("update creation set state = 'created', updated_at = ? where id = ? and state = 'open'")
    .run(new Date().toISOString(), id)
}

/**
 * What Jarvis writes when the folder is chosen (shared/import.ts, seedImport):
 * the draft starts again from these decisions, in this order.
 */
export function seedDecisions(id: number, seeds: Pick<Decision, 'key' | 'label' | 'value' | 'why' | 'state' | 'by' | 'data'>[]): void {
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.exec('begin')
  try {
    d.prepare('delete from creation_decision where creation = ?').run(id)
    const insert = d.prepare(
      `insert into creation_decision (creation, key, label, value, why, state, by, position, data, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    seeds.forEach((x, i) => insert.run(id, x.key, x.label, x.value, x.why, x.state, x.by, i + 1, x.data, now))
    d.prepare('update creation set updated_at = ? where id = ?').run(now, id)
    d.exec('commit')
  } catch (e) {
    d.exec('rollback')
    throw e
  }
}

/** Decisions added after the seed (a folder you checked), after the others. */
export function addDecisions(id: number, seeds: Pick<Decision, 'key' | 'label' | 'value' | 'why' | 'state' | 'by' | 'data'>[]): void {
  const now = new Date().toISOString()
  const d = open(dbPath())
  let position = (d.prepare('select coalesce(max(position), 0) as p from creation_decision where creation = ?').get(id) as { p: number }).p
  const insert = d.prepare(
    `insert or replace into creation_decision (creation, key, label, value, why, state, by, position, data, updated_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  for (const x of seeds) insert.run(id, x.key, x.label, x.value, x.why, x.state, x.by, ++position, x.data, now)
  d.prepare('update creation set updated_at = ? where id = ?').run(now, id)
}

/** What a decision carries beyond its value, changed by you (a sub-project kept or set aside): kept, by you. */
export function setDecisionData(id: number, key: string, data: string): void {
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.prepare("update creation_decision set data = ?, state = 'kept', by = 'you', updated_at = ? where creation = ? and key = ?").run(data, now, id, key)
  d.prepare('update creation set updated_at = ? where id = ?').run(now, id)
}

/** A proposal you accepted as it is: kept, still the AI's, its why intact. */
export function acceptDecision(id: number, key: string): void {
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.prepare("update creation_decision set state = 'kept', updated_at = ? where creation = ? and key = ?").run(now, id, key)
  d.prepare('update creation set updated_at = ? where id = ?').run(now, id)
}

/** A draft's decisions, in the order they were first written. */
export function creationDecisions(id: number): Decision[] {
  return open(dbPath())
    .prepare('select key, label, value, why, state, by, position, updated_at, data, proof from creation_decision where creation = ? order by position, key')
    .all(id) as Decision[]
}

/** A value you corrected: kept, by you; the AI's why no longer holds. */
export function keepDecision(id: number, key: string, value: string): void {
  const now = new Date().toISOString()
  const d = open(dbPath())
  d.prepare(
    "update creation_decision set value = ?, state = 'kept', by = 'you', why = '', updated_at = ? where creation = ? and key = ?",
  ).run(value, now, id, key)
  d.prepare('update creation set updated_at = ? where id = ?').run(now, id)
}

// ── Creating the project for real (ticket 16) ───────────────────────────

/** The draft moves on: creating, back to open on a failure, created, closed. */
export function setCreationState(id: number, state: CreationRow['state'], run?: { project: string; github: boolean }): void {
  const d = open(dbPath())
  const now = new Date().toISOString()
  d.prepare('update creation set state = ?, updated_at = ? where id = ?').run(state, now, id)
  if (run) d.prepare('update creation set project = ?, github = ? where id = ?').run(run.project, run.github ? 1 : 0, id)
}

/** A new run replaces the last one: its steps, all to do, and the boxes left to you. */
export function saveCreationRun(id: number, steps: PlanStep[], todos: Todo[]): void {
  const d = open(dbPath())
  d.exec('begin')
  try {
    d.prepare('delete from creation_step where creation = ?').run(id)
    d.prepare('delete from creation_todo where creation = ?').run(id)
    const step = d.prepare("insert into creation_step (creation, position, spec, state) values (?, ?, ?, 'todo')")
    steps.forEach((s, i) => step.run(id, i, JSON.stringify(s)))
    const todo = d.prepare('insert into creation_todo (creation, id, label, command, position) values (?, ?, ?, ?, ?)')
    todos.forEach((x, i) => todo.run(id, x.id, x.label, x.command, i))
    d.exec('commit')
  } catch (e) {
    d.exec('rollback')
    throw e
  }
}

export function setCreationStep(
  id: number,
  position: number,
  r: Pick<CreationStepRow, 'state' | 'code' | 'output'> & Partial<Pick<CreationStepRow, 'started_at' | 'ended_at'>>,
): void {
  open(dbPath())
    .prepare(
      `update creation_step set state = ?, code = ?, output = ?,
         started_at = coalesce(?, started_at), ended_at = ? where creation = ? and position = ?`,
    )
    .run(r.state, r.code, r.output, r.started_at ?? null, r.ended_at ?? null, id, position)
}

/** The last run of a draft; null before the first. */
export function creationRun(id: number): { steps: CreationStepRow[]; todos: CreationTodoRow[] } | null {
  const d = open(dbPath())
  const rows = d
    .prepare('select position, spec, state, code, output, started_at, ended_at from creation_step where creation = ? order by position')
    .all(id) as { position: number; spec: string; state: CreationStepRow['state']; code: number | null; output: string; started_at: string | null; ended_at: string | null }[]
  if (rows.length === 0) return null
  const todos = d
    .prepare('select id, label, command, done from creation_todo where creation = ? order by position')
    .all(id) as { id: string; label: string; command: string; done: number }[]
  return {
    steps: rows.map(({ spec, ...r }) => ({ ...(JSON.parse(spec) as PlanStep), ...r })),
    todos: todos.map((x) => ({ ...x, done: !!x.done })),
  }
}

export function setCreationTodo(id: number, todo: string, done: boolean): void {
  open(dbPath()).prepare('update creation_todo set done = ? where creation = ? and id = ?').run(done ? 1 : 0, id, todo)
}

/** The decisions now exist: created, each with its proof. Those without one stay as they were. */
export function markDecisionsCreated(id: number, proofs: Record<string, string>): void {
  const d = open(dbPath())
  const now = new Date().toISOString()
  const row = d.prepare("update creation_decision set state = 'created', proof = ?, updated_at = ? where creation = ? and key = ?")
  for (const [key, proof] of Object.entries(proofs)) row.run(proof, now, id, key)
}

/**
 * At launch, a run left « creating » lost its process with the previous
 * Jarvis: its running step failed, interrupted, and the draft is open again.
 */
export function recoverInterruptedCreations(reason: string): void {
  const d = open(dbPath())
  const ids = (d.prepare("select id from creation where state = 'creating'").all() as { id: number }[]).map((r) => r.id)
  for (const id of ids) {
    d.prepare("update creation_step set state = 'failed', output = output || ?, ended_at = ? where creation = ? and state = 'running'").run(
      reason,
      new Date().toISOString(),
      id,
    )
    setCreationState(id, 'open')
  }
}

export function setting(key: string, fallback: string): string {
  const r = open(dbPath()).prepare('select value from setting where key = ?').get(key) as
    | { value: string }
    | undefined
  return r?.value ?? fallback
}

export function setSetting(key: string, value: string): void {
  open(dbPath())
    .prepare('insert or replace into setting (key, value) values (?, ?)')
    .run(key, value)
}

export function putTicket(t: TicketInput): void {
  const now = new Date().toISOString()
  open(dbPath())
    .prepare(
      // The number is set on insert, never on update: a ticket keeps its own
      // for life.
      `insert into ticket (id, project, slug, type, title, phase, criteria_done, criteria_total,
                           valid, created_at, updated_at, number)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
               (select coalesce(max(number), 0) + 1 from ticket where project = ?))
       on conflict(id) do update set project=excluded.project, slug=excluded.slug,
         type=excluded.type, title=excluded.title, phase=excluded.phase,
         criteria_done=excluded.criteria_done, criteria_total=excluded.criteria_total,
         updated_at=excluded.updated_at`,
    )
    .run(
      t.id, t.project, t.slug, t.type, t.title, t.phase,
      t.criteria_done ?? 0, t.criteria_total ?? 0, t.valid === false ? 0 : 1,
      now, now, t.project,
    )
}

/**
 * Update what is read from the draft — title and criteria — WITHOUT touching
 * the phase. An agent's write must never move back a ticket that was already
 * promoted.
 */
export function touchTicket(
  id: string,
  title: string,
  done: number,
  total: number,
): void {
  /* AN EMPTY TITLE IS NOT A TITLE. The screen takes the title from the ticket
     body; until cleanup has written, that body is empty — and closing the view
     then stored that emptiness over the title just typed. The rule lives here
     rather than at each call site: there are three, and the next one would
     forget. */
  const sql =
    title.trim() === ''
      ? 'update ticket set criteria_done = ?, criteria_total = ?, updated_at = ? where id = ?'
      : 'update ticket set title = ?, criteria_done = ?, criteria_total = ?, updated_at = ? where id = ?'
  const args: unknown[] =
    title.trim() === ''
      ? [done, total, new Date().toISOString(), id]
      : [title, done, total, new Date().toISOString(), id]
  open(dbPath())
    .prepare(sql)
    .run(...(args as never[]))
}

export type SessionRow = {
  id: string
  ticket: string
  phase: string
  started_at: string
  ended_at: string | null
  /** the directory it ran in — that is where Claude stored it */
  cwd: string
}

/** Record a session when it starts, under its phase. */
export function openSession(id: string, ticket: string, phase: string, cwd = ''): void {
  open(dbPath())
    .prepare(
      // A session's phase NEVER changes: its role is recorded at first launch
      // (`systemPrompt.snapshot`), so a normalization session stays one even
      // when opened from the plan screen. Relabelling it would resume it under
      // a phase that is not its own, still doing its old job.
      // Reopening a closed session does bring it back to life, though.
      `insert into session (id, ticket, phase, started_at, cwd) values (?, ?, ?, ?, ?)
       on conflict(id) do update set ended_at = null`,
    )
    .run(id, ticket, phase, new Date().toISOString(), cwd)
}

export function closeSession(id: string): void {
  open(dbPath())
    .prepare('update session set ended_at = ? where id = ? and ended_at is null')
    .run(new Date().toISOString(), id)
}

/** A ticket's sessions, oldest first. */
export function sessionsOf(ticket: string): SessionRow[] {
  return open(dbPath())
    .prepare('select * from session where ticket = ? order by started_at')
    .all(ticket) as SessionRow[]
}

/** The latest session of a given phase, if any. */
export function sessionFor(ticket: string, phase: string): SessionRow | null {
  return (open(dbPath())
    .prepare('select * from session where ticket = ? and phase = ? order by started_at desc limit 1')
    .get(ticket, phase) ?? null) as SessionRow | null
}

export type VerdictRow = {
  id: number
  ticket: string
  session: string
  step: string
  verdict: string
  note: string
  at: string
  handled: number
}

/** Record a verdict: a step's (through the MCP tool) or one of Jarvis's own checks. */
export function recordVerdict(v: { ticket: string; session?: string; step: string; verdict: string; note?: string }): void {
  open(dbPath())
    .prepare('insert into verdict (ticket, session, step, verdict, note, at) values (?, ?, ?, ?, ?, ?)')
    .run(v.ticket, v.session ?? '', v.step, v.verdict, v.note ?? '', new Date().toISOString())
}

/**
 * Jarvis handed a step to a ticket session (decision 021): a « started » row,
 * already handled. The step in progress is the last one; its verdict is the
 * first real one after it.
 */
export function recordStarted(ticket: string, step: string, session = ''): void {
  open(dbPath())
    .prepare('insert into verdict (ticket, session, step, verdict, note, at, handled) values (?, ?, ?, ?, ?, ?, 1)')
    .run(ticket, session, step, 'started', '', new Date().toISOString())
}

/** A discussion started fresh: it joins the history (its title is read from its transcript). */
export function recordDiscussion(session: string, project: string): void {
  open(dbPath()).prepare('insert or ignore into discussion (session, project, created_at) values (?, ?, ?)').run(session, project, new Date().toISOString())
}

/** Every discussion, newest first. */
export function discussionsAll(): { session: string; project: string; created_at: string }[] {
  return open(dbPath()).prepare('select session, project, created_at from discussion order by created_at desc').all() as {
    session: string
    project: string
    created_at: string
  }[]
}

/** A ticket's verdicts, oldest first. */
export function verdictsOf(ticket: string): VerdictRow[] {
  return open(dbPath())
    .prepare('select * from verdict where ticket = ? order by id')
    .all(ticket) as VerdictRow[]
}

/** Requests a session left for Jarvis (a discussion asking to start a ticket, or to open the setup), not yet acted on. */
export function pendingScreenRequests(step: string): VerdictRow[] {
  return open(dbPath()).prepare('select * from verdict where step = ? and handled = 0 order by id').all(step) as VerdictRow[]
}

/** Jarvis acted on this row: it won't act on it twice. */
export function markVerdictHandled(id: number): void {
  open(dbPath()).prepare('update verdict set handled = 1 where id = ?').run(id)
}

/** A ticket's worktree and branch, set when it moves to plan. */
export function setTicketWorktree(id: string, worktree: string, branch: string): void {
  open(dbPath())
    .prepare('update ticket set worktree = ?, branch = ?, updated_at = ? where id = ?')
    .run(worktree, branch, new Date().toISOString(), id)
}

export function setTicketType(id: string, type: 'bug' | 'feature'): void {
  open(dbPath())
    .prepare('update ticket set type = ?, updated_at = ? where id = ?')
    .run(type, new Date().toISOString(), id)
}

/** The workflow launched on a ticket: its sheet's name. */
export function setTicketWorkflow(id: string, workflow: string): void {
  open(dbPath())
    .prepare('update ticket set workflow = ?, updated_at = ? where id = ?')
    .run(workflow, new Date().toISOString(), id)
}

export function setTicketSession(id: string, session: string): void {
  open(dbPath())
    .prepare('update ticket set session = ?, updated_at = ? where id = ?')
    .run(session, new Date().toISOString(), id)
}

/** A ticket's original request, set when it is created. */
export function setRequest(id: string, request: string): void {
  open(dbPath())
    .prepare('update ticket set request = ?, updated_at = ? where id = ?')
    .run(request, new Date().toISOString(), id)
}

/** It is CONSUMED at first launch: a request is never sent twice. */
export function takeRequest(id: string): string {
  const r = open(dbPath()).prepare('select request from ticket where id = ?').get(id) as
    | { request: string }
    | undefined
  const d = r?.request ?? ''
  if (d !== '') {
    open(dbPath()).prepare("update ticket set request = '' where id = ?").run(id)
  }
  return d
}

/**
 * Forget a phase's session, to open a FRESH one.
 *
 * A system prompt is frozen at startup and replayed on every resume: a session
 * never changes job, even when its role is corrected. For a new instruction to
 * reach it, there is no other way than starting over. The transcript stays on
 * disk — it is not ours.
 */
export function forgetSession(ticket: string, phase: string): void {
  open(dbPath()).prepare('delete from session where ticket = ? and phase = ?').run(ticket, phase)
}

/** A ticket, by its id. */
export function localTicket(id: string): TicketRow | null {
  return (open(dbPath()).prepare('select * from ticket where id = ?').get(id) ??
    null) as TicketRow | null
}

export function localTickets(): TicketRow[] {
  return open(dbPath())
    .prepare('select * from ticket order by updated_at desc')
    .all() as TicketRow[]
}

export function deleteTicket(id: string): void {
  const d = open(dbPath())
  d.prepare('delete from document where ticket = ?').run(id)
  d.prepare('delete from demo_step where demo in (select id from demo where ticket = ?)').run(id)
  d.prepare('delete from demo where ticket = ?').run(id)
  d.prepare('delete from ticket where id = ?').run(id)
}

// ── A ticket's web previews ─────────────────────────────────────────────────

export type Preview = { id: number; url: string; title: string; phase: string }

export function previews(ticket: string): Preview[] {
  return open(dbPath())
    .prepare('select id, url, title, phase from preview where ticket = ? order by id')
    .all(ticket) as Preview[]
}

/** Open a preview. The same URL twice makes a single tab. */
export function openPreview(d: {
  ticket: string
  url: string
  title: string
  phase: string
}): void {
  const db = open(dbPath())
  const existing = db
    .prepare('select id from preview where ticket = ? and url = ?')
    .get(d.ticket, d.url) as { id: number } | undefined
  if (existing) {
    db.prepare('update preview set title = ?, opened_at = ? where id = ?').run(
      d.title,
      new Date().toISOString(),
      existing.id,
    )
    return
  }
  db.prepare(
    'insert into preview (ticket, url, title, phase, opened_at) values (?, ?, ?, ?, ?)',
  ).run(d.ticket, d.url, d.title, d.phase, new Date().toISOString())
}

export function closePreview(id: number): void {
  open(dbPath()).prepare('delete from preview where id = ?').run(id)
}

// ── Figma: a project's files, a ticket's screen ─────────────────────────────

export function figmaFiles(project: string): FigmaFile[] {
  return open(dbPath())
    .prepare('select id, project, name, link, added_at, account from figma_file where project = ? order by id')
    .all(project) as FigmaFile[]
}

/**
 * Link a Figma file to a project, with the account it depends on (none: the
 * first account, guessed at read time). The same link twice makes a single one.
 */
export function addFigmaFile(project: string, name: string, link: string, account: number | null = null): FigmaFile[] {
  const db = open(dbPath())
  const trimmed = link.trim()
  if (!isFigmaLink(trimmed)) throw new Error("Ce n'est pas un lien Figma.")
  const existing = db.prepare('select id from figma_file where project = ? and link = ?').get(project, trimmed)
  if (!existing)
    db.prepare('insert into figma_file (project, name, link, added_at, account) values (?, ?, ?, ?, ?)').run(
      project,
      name.trim() || nameFromLink(trimmed),
      trimmed,
      new Date().toISOString(),
      account,
    )
  return figmaFiles(project)
}

/** The account a project's Figma file depends on. */
export function setFigmaFileAccount(id: number, account: number | null): void {
  open(dbPath()).prepare('update figma_file set account = ? where id = ?').run(account, id)
}

// ── Figma accounts ──────────────────────────────────────────────────────────
//
// The token column holds the token ENCRYPTED by the main process
// (figmaAccounts.ts, Electron's safeStorage). Nothing here sees it in clear,
// and `figmaAccounts` never returns it.

type FigmaAccountRow = {
  id: number
  name: string
  slug: string
  token: string
  token_handle: string
  token_added_at: string
  token_expires_at: string
  token_state: string
}

const accountRows = (): FigmaAccountRow[] =>
  open(dbPath()).prepare('select * from figma_account order by id').all() as FigmaAccountRow[]

/** The accounts, oldest first — the first one takes the links without account. No token in there. */
export function figmaAccounts(): FigmaAccount[] {
  return accountRows().map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    token: r.token
      ? {
          handle: r.token_handle,
          addedAt: r.token_added_at,
          expiresAt: r.token_expires_at,
          state: r.token_state === 'redo' ? 'redo' : 'ok',
        }
      : null,
  }))
}

/**
 * Add an account. Its slug is set once and never changes: it names its web
 * connection, its MCP server and its variable. The first account takes the
 * links that had none.
 */
export function addFigmaAccount(name: string): FigmaAccount[] {
  const clean = name.trim()
  if (!clean) throw new Error('Le compte a besoin d’un nom.')
  const db = open(dbPath())
  const rows = accountRows()
  const slug = accountSlug(clean, rows.map((r) => r.slug))
  const { lastInsertRowid } = db
    .prepare('insert into figma_account (name, slug, created_at) values (?, ?, ?)')
    .run(clean, slug, new Date().toISOString())
  if (rows.length === 0) db.prepare('update figma_file set account = ? where account is null').run(lastInsertRowid as number)
  return figmaAccounts()
}

/**
 * The account a creation draft's Figma link was attached to: its `data` carries
 * the account's slug (`{"account":"basta"}`, written by creation_figma_set).
 * Null without one, or for an account removed since.
 */
export function figmaAccountOfData(data: string): number | null {
  let slug = ''
  try {
    slug = String((JSON.parse(data || '{}') as { account?: unknown }).account ?? '')
  } catch {
    return null
  }
  return slug ? (accountRows().find((r) => r.slug === slug)?.id ?? null) : null
}

/** Remove an account and its token; its links go back to « no account » (the first one). */
export function removeFigmaAccount(id: number): FigmaAccount[] {
  const db = open(dbPath())
  db.prepare('delete from figma_account where id = ?').run(id)
  db.prepare('update figma_file set account = null where account = ?').run(id)
  return figmaAccounts()
}

/** An account's ENCRYPTED token (base64), empty without one. Main process only. */
export function figmaTokenCipher(id: number): string {
  return accountRows().find((r) => r.id === id)?.token ?? ''
}

/** Store an account's encrypted token, who it belongs to and until when. Empty `cipher` removes it. */
export function setFigmaToken(
  id: number,
  t: { cipher: string; handle: string; addedAt: string; expiresAt: string },
): void {
  open(dbPath())
    .prepare(
      "update figma_account set token = ?, token_handle = ?, token_added_at = ?, token_expires_at = ?, token_state = ? where id = ?",
    )
    .run(t.cipher, t.handle, t.addedAt, t.expiresAt, t.cipher ? 'ok' : '', id)
}

/** The token answered 403: expired or revoked, to redo. */
export function setFigmaTokenState(id: number, state: 'ok' | 'redo'): void {
  open(dbPath()).prepare('update figma_account set token_state = ? where id = ?').run(state, id)
}

/** The screen Theo looks at in a ticket's Figma tab: the file, the frame, the account. */
export function setFigmaView(ticket: string, v: { link: string; fileKey: string; nodeId: string; account: number | null }): void {
  open(dbPath())
    .prepare(
      `insert into figma_view (ticket, link, file_key, node_id, account, updated_at) values (?, ?, ?, ?, ?, ?)
       on conflict(ticket) do update set link = excluded.link, file_key = excluded.file_key, node_id = excluded.node_id,
         account = excluded.account, updated_at = excluded.updated_at`,
    )
    .run(ticket, v.link, v.fileKey, v.nodeId, v.account, new Date().toISOString())
}

export function figmaView(ticket: string): { link: string; file_key: string; node_id: string; account: number | null } | null {
  return (
    (open(dbPath()).prepare('select link, file_key, node_id, account from figma_view where ticket = ?').get(ticket) as
      | { link: string; file_key: string; node_id: string; account: number | null }
      | undefined) ?? null
  )
}

export function removeFigmaFile(id: number): void {
  open(dbPath()).prepare('delete from figma_file where id = ?').run(id)
}

/** Store a ticket's PR: number, link, and the state GitHub reports. */
export function setTicketPR(id: string, prNumber: number, url: string, state: string): void {
  open(dbPath())
    .prepare('update ticket set pr = ?, pr_url = ?, pr_state = ?, updated_at = ? where id = ?')
    .run(prNumber, url, state, new Date().toISOString(), id)
}

/** The ticket is carried by the jarvis:ticket skill from now on. */
export function setDriver(id: string, driver: '' | 'skill'): void {
  open(dbPath()).prepare('update ticket set driver = ? where id = ?').run(driver, id)
}

/** What the board shows for a ticket the session carries, until the session says otherwise. */
export function setLife(id: string, state: string, note: string): void {
  open(dbPath()).prepare('update ticket set life_state = ?, life_note = ?, life_at = ? where id = ?').run(state, note, new Date().toISOString(), id)
}

/** The values the sessions created, waiting to be encrypted; each one is read once and deleted. */
export function takePendingSecrets(): { scope: 'project' | 'studio'; project: string; name: string; value: string }[] {
  const d = open(dbPath())
  const l = d.prepare('select id, scope, project, name, value from secret_pending order by id').all() as {
    id: number
    scope: 'project' | 'studio'
    project: string
    name: string
    value: string
  }[]
  for (const r of l) d.prepare('delete from secret_pending where id = ?').run(r.id)
  return l
}

/** A PR's state read from GitHub — open, merged, closed — and its CI's. */
export function setPRState(id: string, state: string, ci: string): void {
  open(dbPath()).prepare('update ticket set pr_state = ?, pr_ci = ? where id = ?').run(state, ci, id)
}

/** A ticket's Figma link; empty to clear it. */
export function setTicketFigma(id: string, link: string): void {
  const trimmed = link.trim()
  if (trimmed !== '' && !isFigmaLink(trimmed)) throw new Error("Ce n'est pas un lien Figma.")
  open(dbPath())
    .prepare('update ticket set figma = ?, updated_at = ? where id = ?')
    .run(trimmed, new Date().toISOString(), id)
}

// ── A ticket's content ──────────────────────────────────────────────────────
//
// The ticket lives in the database, not in a file. The agent reaches it through
// the atelier's MCP server, which makes its shape ENFORCEABLE. Amendments are
// what the old phases added along the way: nothing writes them anymore, the
// earlier ones stay readable under the ticket.

export type Amendment = {
  id: number
  ticket: string
  target: string
  phase: string
  session: string
  text: string
  written_at: string
}

/** Write the ticket body: by cleanup, or by the human by hand. */
export function writeBody(id: string, body: string, title: string): void {
  open(dbPath())
    .prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?')
    .run(body, title, new Date().toISOString(), id)
}

/** The amendments added to the ticket along the way, oldest first. */
export function amendments(ticket: string): Amendment[] {
  return open(dbPath())
    .prepare("select * from amendment where ticket = ? and target = 'ticket' order by id")
    .all(ticket) as Amendment[]
}
