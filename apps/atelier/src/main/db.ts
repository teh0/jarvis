import { DatabaseSync } from 'node:sqlite'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Inventory } from '../shared/types.js'
import type {
  ProjectRow,
  TicketRow,
  MissionRow,
  RunRow,
} from '../shared/entities.js'
import type { ReleaseShipment, ReleaseStage, ShipmentWithTickets } from '../shared/releases.js'
import { shipmentLinksOf, type ShipmentLink } from '../shared/shipmentLinks.mjs'
import { handBackOf, parseHandBack } from './handBack.js'
import { commitKnown } from './gitFacts.js'
import { tickBox } from '../shared/planBoxes.mjs'
import { prRepoFromUrl, type PrCheck, type PrCi, type PrState, type TicketPr } from '../shared/pr.js'
import { accountSlug, fileKeyOf, type FigmaAccount } from '../shared/figma.js'
import { t } from '../shared/i18n/index.js'
import { TICKET_KEY } from '../shared/format.js'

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
    name: 'the base: readings, settings, projects, tickets',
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
    name: "the session's id, kept on the ticket",
    run: (d) => addColumn(d, 'ticket', 'session', "text not null default ''"),
  },
  {
    // The code moved to English; the schema follows, without losing a row.
    name: 'the schema moves to English',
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
    name: 'the ticket\'s phase, and its GitHub links',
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
    name: 'the criteria counted on the ticket',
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
    name: 'one session per phase, all kept',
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
    name: 'the phases take their names',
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
    name: 'the ticket\'s content moves into the database',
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
    name: 'a ticket is validated, or still being built',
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
    name: 'the original request, kept for later',
    run: (d) => {
      // A request is captured when it arrives and normalized when there is
      // time. It waits here until a session takes it.
      addColumn(d, 'ticket', 'demande', "text not null default ''")
    },
  },
  {
    name: 'the ticket\'s size',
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
    name: 'a ticket\'s web previews',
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
    name: 'the board\'s states say what may follow',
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
    name: 'the workflow carrying the ticket',
    run: (d) => {
      // The name of the workflow sheet launched on the ticket (decision 011).
      // Null until someone launches it: an earlier ticket, or one still to do,
      // has no workflow, and we do not invent one for it.
      addColumn(d, 'ticket', 'workflow', 'text')
    },
  },
  {
    name: 'the cleanup, then the workflow',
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
    name: 'the workflow\'s documents, kept in the database, every version',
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
    name: 'a short number per ticket, sequential per project',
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
    name: 'the project sheet, and the demo with its proofs',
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
      // by hand (the "run the demo now" button).
      d.prepare("insert or ignore into setting (key, value) values ('demo_depuis', ?)").run(
        new Date().toISOString(),
      )
    },
  },
  {
    name: 'a project\'s Figma files, and a ticket\'s Figma link',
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
    name: 'the link and state of a ticket\'s PR',
    run: (d) => {
      addColumn(d, 'ticket', 'pr_url', "text not null default ''")
      addColumn(d, 'ticket', 'pr_etat', "text not null default ''")
    },
  },
  {
    // "Never touch" becomes "Guardrails": what no agent does, the releasing
    // one included. The old name suggested a list of files, and contradicted
    // the release. What is written is kept.
    name: 'the project sheet\'s guardrails',
    run: (d) => renameColumns(d, 'fiche_projet', { jamais: 'garde_fous' }),
  },
  {
    // The image chosen for a project. Without it, the atelier takes the app
    // icon from the repo (main/projectIcon.ts): nothing to store.
    name: 'a project\'s image',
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
    name: 'the project sheet\'s release field',
    run: (d) => addColumn(d, 'fiche_projet', 'livraison', "text not null default ''"),
  },
  {
    // A PR's CI state, read along with its state: "À livrer" says whether it
    // can go (a red CI blocks the release).
    name: 'the CI of a ticket\'s PR',
    run: (d) => addColumn(d, 'ticket', 'pr_ci', "text not null default ''"),
  },
  {
    // Nothing changes in a sheet without Theo's approval, and what changes is
    // kept: a field, the before, the after, who proposed it and why. Going
    // back is one more row, never a rewrite of these.
    name: 'the project sheet\'s history',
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
    name: 'the releases',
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
      // "release" is an SQLite keyword: the tables are plural.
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
    // The "view" field becomes a list (decision 012, 2026-10-11): an old single value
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
    // The "connections" step became "MCP servers" (ticket 07): a tunnel
    // left on that step reopens on its new name.
    name: 'set-up step connections renamed mcp',
    run: (d) => d.exec(`update project_setup set step = 'mcp' where step = 'connections'`),
  },
  {
    // The "AI tools" step became "workflows" (2026-10-11): a
    // tunnel left on that step reopens on its new name.
    name: 'set-up step tools renamed workflows',
    run: (d) => d.exec(`update project_setup set step = 'workflows' where step = 'tools'`),
  },
  {
    // The workflows (.scratch/onboarding-tickets/issues/05): the sheets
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
    // the "view" field loses its fixed value and becomes a sentence, the address
    // joins "launch". The history is kept, its "view" values made text so
    // that reverting to an older version writes text back.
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
    // Secrets (a project's secrets): per project or for the studio,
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
      // "Attempt 2" said nothing of why there was a second one.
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
  {
    // A release told by its session (release_progress): its stage, its parts, what ships.
    name: 'release: the progress its session declares',
    run: (d) => addColumn(d, 'releases', 'progress', "text not null default ''"),
  },
  {
    // The project's map, as its setup session declares it (project_sketch): the screen draws it.
    name: 'project: the sketch its setup session declares',
    run: (d) => addColumn(d, 'project', 'sketch', "text not null default ''"),
  },
  {
    // A project can span several repositories (Theo, 2026-10-15): its own folder is the primary,
    // the others are attached here, each a folder on this Mac.
    name: 'project: its secondary repositories',
    run: (d) =>
      d.exec(`
        create table if not exists project_repo (
          project  text not null,
          path     text not null,
          added_at text not null,
          primary key (project, path)
        );
      `),
  },
  {
    // Projects are added through their setup session now (Theo, 2026-10-15): the old creation
    // flow (its draft, decisions, run steps and boxes), the old project sheet and its history,
    // the set-up tunnel's step, workflows and sub-project choices — nothing reads them any more.
    // A project's sub-projects are what the detection sees in its repo.
    name: 'drop the old creation flow and project sheets',
    run: (d) =>
      d.exec(`
        drop table if exists creation_todo;
        drop table if exists creation_step;
        drop table if exists creation_decision;
        drop table if exists creation;
        drop table if exists sheet_history;
        drop table if exists project_sheet;
        drop table if exists project_workflow;
        drop table if exists project_scope;
        drop table if exists project_setup;
      `),
  },
  {
    // The factory (Theo, 2026-10-18): a site manager session builds the app ticket after ticket
    // while the person is away. A ticket it wrote says so (`origin`), with the last move it was
    // told of (`origin_seen`, a `life_at`); a project says whether its factory runs, why it
    // paused, and what it may spend (USD, measured as the API would bill). The site manager's
    // sessions are kept, to add up what the factory cost.
    name: 'the factory: its tickets, its state per project, its sessions',
    run: (d) => {
      addColumn(d, 'ticket', 'origin', "text not null default ''")
      addColumn(d, 'ticket', 'origin_seen', "text not null default ''")
      addColumn(d, 'project', 'factory', "text not null default ''")
      addColumn(d, 'project', 'factory_reason', "text not null default ''")
      addColumn(d, 'project', 'factory_budget', 'real not null default 50')
      d.exec(`
        create table if not exists factory_session (
          session    text primary key,
          project    text not null,
          started_at text not null
        );
      `)
    },
  },
  {
    // A big task cut in tickets that ship in order (Theo, 2026-10-19: the API in prod before the SDK
    // that calls it): a ticket names those it waits on — their ids, comma-separated — and starts once
    // their PR is merged.
    name: 'a ticket waits on others',
    run: (d) => addColumn(d, 'ticket', 'blocked_by', "text not null default ''"),
  },
  {
    // What the release must know about a ticket, left by its session (Theo, 2026-10-19): what goes
    // first, migrations, secrets to set in prod, what can't be undone, what to publish after.
    name: 'a ticket leaves a note for the release',
    run: (d) => addColumn(d, 'ticket', 'release_note', "text not null default ''"),
  },
  {
    // Where a test step is played — iOS, Android, the back office, the API —, declared by the session that
    // writes the scenario (2026-10-21: solid, never guessed from the text): the demo tab groups on it.
    name: 'a demo step says where it is played',
    run: (d) => addColumn(d, 'demo_step', 'surface', "text not null default ''"),
  },
  {
    // A step's name in a few words, declared with the scenario (2026-10-21: the demo tab was still too dense
    // to read): the list reads in names, the gesture and its code unfold under it.
    name: 'a demo step has a short title',
    run: (d) => addColumn(d, 'demo_step', 'title', "text not null default ''"),
  },
  {
    // A ticket's PRs in a table of their own (Theo, 2026-10-21): one ticket touched appwin-v2 and appwin-infra,
    // the session linked the infra's PR, it took the ticket's only place, and the "validate and open the PR" button never
    // came for the code's. One row per PR; `own`: in the project's repo, the one that button opens.
    name: 'a ticket has its PRs, one per repo',
    run: (d) => {
      d.exec(`
        create table if not exists pull_request (
          ticket    text not null references ticket(id) on delete cascade,
          repo      text not null,
          number    integer not null,
          url       text not null,
          state     text not null default '',
          ci        text not null default '',
          own       integer not null default 0,
          opened_at text not null,
          primary key (ticket, url)
        );
      `)
      if (!columnNames(d, 'ticket').includes('pr_url')) return
      const old = d.prepare("select id, project, pr, pr_url, pr_state, pr_ci, updated_at from ticket where pr_url <> ''").all() as {
        id: string
        project: string
        pr: number | null
        pr_url: string
        pr_state: string
        pr_ci: string
        updated_at: string
      }[]
      for (const t of old) {
        const repo = prRepoFromUrl(t.pr_url) ?? ''
        d.prepare('insert or ignore into pull_request (ticket, repo, number, url, state, ci, own, opened_at) values (?, ?, ?, ?, ?, ?, ?, ?)').run(
          t.id, repo, t.pr ?? 0, t.pr_url, t.pr_state, t.pr_ci, repo === githubRepoOf(t.project) ? 1 : 0, t.updated_at,
        )
      }
      for (const c of ['pr', 'pr_url', 'pr_state', 'pr_ci']) d.exec(`alter table ticket drop column ${c}`)
    },
  },
  {
    // A mission (2026-10-22): a discussion the person turned into a piece of work. The same session is its
    // brain; the map it declares (mission_write) is drawn beside the conversation.
    name: 'a mission: a discussion turned into a piece of work',
    run: (d) =>
      d.exec(`
        create table if not exists mission (
          id         text primary key,
          project    text not null,
          number     integer not null,
          session    text not null unique,
          title      text not null default '',
          status     text not null default 'discussion',
          goal       text not null default '',
          decisions  text not null default '',
          learned    text not null default '',
          created_at text not null,
          updated_at text not null,
          go_at      text,
          done_at    text,
          unique (project, number)
        );
      `),
  },
  {
    // A mission's tickets (2026-10-22): its brain declares each one (mission_ticket) — its place in the
    // mission, written in full or still rough, where it stands, its step, and what it waits on you for.
    name: "a ticket belongs to a mission, with its step and what it waits for",
    run: (d) => {
      for (const [c, def] of [
        ['mission', "text not null default ''"],
        ['position', 'integer not null default 0'],
        ['detail', "text not null default ''"],
        ['status', "text not null default ''"],
        ['step', "text not null default ''"],
        ['wait_kind', "text not null default ''"],
        ['wait_text', "text not null default ''"],
        ['drop_reason', "text not null default ''"],
      ]) addColumn(d, 'ticket', c, def)
      d.exec('create index if not exists idx_ticket_mission on ticket(mission, position)')
    },
  },
  {
    // A mission's runs (2026-10-22): each agent its brain or one of its agents starts, from Claude Code's
    // own hooks — the Agent call that starts it, the SubagentStop that ends it. A step's start and end are
    // facts, never guessed from what anyone says.
    name: 'a run: one agent started for a mission, from its start to its end',
    run: (d) =>
      d.exec(`
        create table if not exists run (
          id          text primary key,
          session     text not null,
          mission     text not null default '',
          ticket      text not null default '',
          parent      text not null default '',
          step        text not null default '',
          agent       text not null default '',
          description text not null default '',
          started_at  text not null,
          ended_at    text,
          outcome     text not null default '',
          summary     text not null default ''
        );
        create index if not exists idx_run_mission on run(mission, started_at);
      `),
  },
  {
    // A mission's note as entries (2026-10-22): each line its brain writes under its decisions or what was
    // learned, with the moment Jarvis first saw it — a date per addition, never guessed from the text.
    name: "a mission's note keeps when each line was added",
    run: (d) => addColumn(d, 'mission', 'notes', "text not null default '[]'"),
  },
  {
    // A mission's working folder (2026-10-22): a worktree of its own, made at the person's go, where every
    // step works — the person's copy of the project is never touched.
    name: 'a mission works in a folder of its own',
    run: (d) => {
      addColumn(d, 'mission', 'folder', "text not null default ''")
      addColumn(d, 'mission', 'branch', "text not null default ''")
    },
  },
  {
    // A mission's brief (2026-10-22: an overall summary, like a task's ticket part): what it
    // does and why, what's in and out, when it's done — rewritten whole by its brain as the scope moves.
    name: 'a mission has a brief',
    run: (d) => addColumn(d, 'mission', 'brief', "text not null default ''"),
  },
  {
    // A project's release tracks (2026-10-22): one per part, its stages in order, as the release agent of a
    // mission read them in `.jarvis/release.md` (release_stages). A stage gone from release.md stays, retired:
    // the shipments that reached it still read. Not the old `releases` tables, which belong to a removed flow.
    name: "a project's release tracks, one per part",
    run: (d) =>
      d.exec(`
        create table if not exists release_stage (
          project      text not null,
          part         text not null,
          position     integer not null,
          key          text not null,
          label        text not null,
          gate         text not null default 'auto',
          irreversible integer not null default 0,
          retired      integer not null default 0,
          updated_at   text not null,
          primary key (project, part, key)
        );
      `),
  },
  {
    // What reached where (2026-10-22): each action moving a part's changes to a stage, recorded by the release
    // agent (release_record), with the tickets it carries — one or many, from one or many missions. Never guessed
    // from git: the screen draws what was declared.
    name: 'a shipment: changes of a part moved to a stage, with its tickets',
    run: (d) =>
      d.exec(`
        create table if not exists release_shipment (
          id         text primary key,
          project    text not null,
          part       text not null,
          stage      text not null,
          state      text not null,
          ref        text not null default '',
          rollout    integer,
          proof      text not null default '',
          link       text not null default '',
          retries    text,
          session    text not null default '',
          run        text,
          started_at text not null,
          updated_at text not null,
          ended_at   text
        );
        create index if not exists idx_release_shipment_project on release_shipment(project, part, stage);
        create table if not exists release_shipment_ticket (
          shipment text not null references release_shipment(id) on delete cascade,
          ticket   text not null,
          primary key (shipment, ticket)
        );
        create index if not exists idx_release_shipment_ticket on release_shipment_ticket(ticket);
      `),
  },
  {
    // A PR's checks as GitHub reports them (2026-10-24): each one's name, outcome and the page of its run, so the
    // screen opens the run itself — never an address made up from the PR's.
    name: 'a PR keeps its checks',
    run: (d) => addColumn(d, 'pull_request', 'checks', "text not null default '[]'"),
  },
  {
    // A shipment's links, typed (2026-10-24): the PR it merges, the CI run, the deployment or build, the release
    // page… each with its kind and label, as the release agent declares them (shared/shipmentLinks.mjs). The old
    // untyped `link` stays and reads back as one link of kind `other`.
    name: 'a shipment has typed links',
    run: (d) => addColumn(d, 'release_shipment', 'links', "text not null default '[]'"),
  },
  {
    // Jarvis on the phone (2026-10-24): each mission or discussion its topic in the person's Telegram group — the
    // chat's key, its session, and the topic's id there. Closed once its mission is done.
    name: 'a conversation has its topic in the Telegram group',
    run: (d) =>
      d.exec(`
        create table if not exists telegram_topic (
          key        text primary key,
          session    text not null,
          thread     integer not null,
          name       text not null,
          closed     integer not null default 0,
          created_at text not null
        );
      `),
  },
  {
    // What a mission's brain must come back to, and what it waits on the person for (2026-10-25): the brain of
    // mission 1 of appwin kept its dated checks, its stop points and its open questions under "learned", the one
    // place the map had — a fresh session reading the map could not have found them.
    name: 'a mission keeps what to follow up and what waits on the person',
    run: (d) => {
      addColumn(d, 'mission', 'followups', "text not null default ''")
      addColumn(d, 'mission', 'pending', "text not null default ''")
    },
  },
  {
    // What a turn changed, read from git at its end (2026-10-25, decision 029: a turn's changed files are read from
    // git, not from the session's own edits): by the message that began it, the HEAD it began on and
    // each file's counts. Kept so the card says the same thing when the conversation is read again from its transcript.
    name: 'a turn keeps what git counted',
    run: (d) =>
      d.exec(`
        create table if not exists turn_facts (
          uuid    text primary key,
          session text not null,
          at      text not null,
          head    text not null default '',
          files   text not null default '[]'
        );
        create index if not exists idx_turn_facts_session on turn_facts(session);
      `),
  },
  {
    // A mission's gallery (2026-10-29): a diagram, a chart or a picture kept from its conversation, by the person or by
    // its brain (gallery_keep), each with a copy of what it shows — the source, the spec, the bytes —, never a link
    // into the transcript, which a summary rewrites. `anchor` finds it again in the conversation (shared/gallery.mjs);
    // the same media is kept once.
    name: "a mission's gallery",
    run: (d) =>
      d.exec(`
        create table if not exists gallery_item (
          id         text primary key,
          mission    text not null,
          kind       text not null,
          title      text not null default '',
          source     text not null default '',
          bytes      blob,
          media_type text not null default '',
          anchor     text not null,
          kept_by    text not null,
          kept_at    text not null,
          unique (mission, anchor)
        );
      `),
  },
  {
    // A mission deleted by the person (2026-11-02, a right click): out of every list, its folder freed, its rows kept —
    // its tickets travel in releases that carry other missions' too.
    name: 'a mission can be deleted',
    run: (d) => addColumn(d, 'mission', 'deleted_at', 'text'),
  },
  {
    // An app variable asked for: the repo's `.env` file it goes to (shared/envFile.mjs), not the store; '' for a secret of Jarvis's.
    name: 'a secret request can name its .env file',
    run: (d) => addColumn(d, 'secret_request', 'file', "text not null default ''"),
  },
  {
    // A secret asked for a server of Jarvis's list for every project: stored for every project (main/secrets.ts EVERYWHERE).
    name: 'a secret request can be for every project',
    run: (d) => addColumn(d, 'secret_request', 'scope', "text not null default 'project'"),
  },
  {
    // A discussion's title said by Jarvis (2026-11-12, « plusieurs conversations portent le même nom »): named by its
    // session (the conversation_title tool) or renamed by the person; '' reads the transcript's, as before.
    name: 'a discussion keeps the title it was given',
    run: (d) => addColumn(d, 'discussion', 'title', "text not null default ''"),
  },
  {
    // One vault, one word (2026-11-12): a secret of Jarvis's is for this project or `global`, and a global one reaches
    // every project — the ones added later too — but those that switched it off (`secret_off`). The studio's secrets
    // linked to a few projects only keep exactly that reach: switched off in every other known project.
    name: "one vault: the studio's secrets become global, switched off where they didn't reach",
    run: (d) => {
      d.exec(`
        create table if not exists secret_off (
          project text not null,
          name    text not null,
          primary key (project, name)
        );
      `)
      const links = d.prepare('select project, name from secret_link').all() as { project: string; name: string }[]
      const everywhere = new Set(links.filter((l) => l.project === '*').map((l) => l.name))
      const projects = (d.prepare('select path from project').all() as { path: string }[]).map((p) => p.path)
      const off = d.prepare('insert or ignore into secret_off (project, name) values (?, ?)')
      for (const { name } of d.prepare("select name from secret where scope = 'studio'").all() as { name: string }[]) {
        if (everywhere.has(name)) continue
        const linked = new Set(links.filter((l) => l.name === name).map((l) => l.project))
        for (const p of projects) if (!linked.has(p)) off.run(p, name)
      }
      d.exec(`
        update secret set scope = 'global' where scope = 'studio';
        update secret_leak set scope = 'global' where scope = 'studio';
        update secret_request set scope = 'global' where scope = 'all';
        drop table secret_link;
      `)
      // A session's value waited here in clear; from now on it waits sealed (shared/sealed.mjs).
      d.exec('delete from secret_pending')
    },
  },
  {
    // A project's Figma links live in its foundation (`jarvis.yaml`, `figma:`, 2026-11-17): Jarvis keeps only what is
    // the person's, which account reads which file, by its key. The links of `figma_file` stay until main copies them
    // into the project's `jarvis.yaml` (main/figmaLinks.ts), once, then leave.
    name: "figma: the account that reads each file, the links themselves in jarvis.yaml",
    run: (d) => {
      d.exec(`
        create table if not exists figma_file_account (
          file       text primary key,
          account    integer not null,
          updated_at text not null
        );
      `)
      const keep = d.prepare('insert or ignore into figma_file_account (file, account, updated_at) values (?, ?, ?)')
      const rows = d.prepare('select link, account, added_at from figma_file where account is not null order by id').all() as { link: string; account: number; added_at: string }[]
      for (const r of rows) if (fileKeyOf(r.link)) keep.run(fileKeyOf(r.link), r.account, r.added_at)
    },
  },
  {
    // A project's « À faire » (2026-12-02, shared/todos.mjs): what the person jots to do later, by them or by a session
    // at their word — then `session` is the conversation it was noted from. Done while `done_at` is set.
    name: "a project's to-do list",
    run: (d) =>
      d.exec(`
        create table if not exists todo (
          id         integer primary key,
          project    text not null,
          text       text not null,
          session    text not null default '',
          created_at text not null,
          done_at    text
        );
        create index if not exists idx_todo_project on todo(project);
      `),
  },
  {
    // A mission or a discussion kept in the sidebar's « Favoris » (Theo, 2026-12-09), by its session, whichever project.
    name: 'a conversation can be a favorite',
    run: (d) =>
      d.exec(`
        create table if not exists favorite (
          session    text primary key,
          created_at text not null
        );
      `),
  },
]

/** A folder's GitHub repo, `owner/name`, from its `origin`; '' when it has none. */
export function githubRepoOf(folder: string): string {
  try {
    const url = execFileSync('git', ['-C', folder, 'remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    return /github\.com[:/](.+?)(?:\.git)?$/.exec(url)?.[1] ?? ''
  } catch {
    return ''
  }
}

/** Each step's name, in order: a test replays a step by its name. */
export const STEP_NAMES = STEPS.map((s) => s.name)

// ── For the old project sheet's migrations ──────────────────────────────────

/**
 * The old fixed values of the "view" field, as the sentence that replaces them.
 * Stored text read by the agents and shown on screen: in French, as the sheets were written.
 */
const VIEWER_WORDS: Record<string, string> = {
  'ios-simulator': 'simulateur iOS',
  'android-emulator': 'émulateur Android',
  browser: 'navigateur',
  terminal: 'terminal',
  none: 'aucun',
}

/**
 * The "view" field as a sentence: the old stored list (`["ios-simulator","browser"]`),
 * an old single value or an array becomes a French sentence (iOS simulator and browser).
 * Anything else is already free text, and is kept as written.
 */
export function viewAsSentence(raw: unknown): string {
  let items: unknown[] | null = null
  if (Array.isArray(raw)) items = raw
  else if (typeof raw === 'string') {
    const s = raw.trim()
    if (s.startsWith('[')) {
      try {
        const parsed: unknown = JSON.parse(s)
        if (Array.isArray(parsed)) items = parsed
      } catch {
        /* not a list: free text */
      }
    } else if (s && s.split(',').every((x) => x.trim() in VIEWER_WORDS)) items = s.split(',')
    if (items === null) return s
  } else return ''
  const words = [...new Set(items.map((x) => String(x).trim()))].map((x) => VIEWER_WORDS[x] ?? x).filter(Boolean)
  if (words.length === 0) return ''
  const sentence = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} et ${words.at(-1)}`
  return sentence.charAt(0).toUpperCase() + sentence.slice(1)
}

/** The "launch" field with the old "address" field in it, unless it already says it. */
export function withAddress(launch: string, url: string): string {
  const u = url.trim()
  const l = launch.trim()
  if (!u || l.includes(u)) return l
  return l ? `${l}\n\nAdresse : ${u}` : `Adresse : ${u}`
}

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
      throw new Error(t('main.db.migrationFailed', { step: i + 1, name: STEPS[i].name, error: (e as Error).message }))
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

/** The step each agent does: what a run started by the brain is for. */
const STEP_OF_AGENT: Record<string, string> = { planner: 'plan', implementer: 'code', reviewer: 'review', demo: 'demo', release: 'release', 'foundation-updater': 'foundation' }

/**
 * An agent starts (its Agent call, from the hook). Started by the brain of a mission: it works on the
 * ticket the brain set at its step (mission_ticket) — the most recently moved one. Started by another
 * agent (a builder by the implementer): it belongs where its parent does.
 */
export function openRun(r: { id: string; session: string; parent: string; agent: string; description: string; at: string }): void {
  const d = open(dbPath())
  if (d.prepare('select 1 from run where id = ?').get(r.id)) return
  const agent = r.agent.replace(/^jarvis:/, '')
  let mission = ''
  let ticket = ''
  let step = ''
  const up = r.parent ? (d.prepare('select mission, ticket, step from run where id = ?').get(r.parent) as { mission: string; ticket: string; step: string } | undefined) : undefined
  if (up) ({ mission, ticket, step } = up)
  else {
    const m = d.prepare('select id from mission where session = ?').get(r.session) as { id: string } | undefined
    mission = m?.id ?? ''
    step = STEP_OF_AGENT[agent] ?? ''
    if (mission) {
      // The ticket the brain names in the call's description ("Plan APP-30"): the fact. Seven planners sent at once
      // on 2026-10-24 all landed on the one ticket last moved to the plan step, and a fresh brain reading the map saw
      // ticket 7 planned seven times.
      const named = TICKET_KEY.exec(r.description)
      const byId = named ? (d.prepare('select id from ticket where mission = ? and number = ?').get(mission, Number(named[1])) as { id: string } | undefined) : undefined
      const byStep = !byId && step
        ? (d.prepare("select id from ticket where mission = ? and step = ? and status in ('running', 'waiting') order by updated_at desc limit 1").get(mission, step) as { id: string } | undefined)
        : undefined
      ticket = byId?.id ?? byStep?.id ?? ''
    }
  }
  if (!mission) return
  d.prepare('insert into run (id, session, mission, ticket, parent, step, agent, description, started_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    r.id, r.session, mission, ticket, r.parent, step, agent, r.description, r.at,
  )
}

/**
 * An agent the session saw end — its answer came back, the SubagentStop hook fired, or the SDK told its background
 * task stopped, failed or ended —, and the agents it had sent with it, which can't outlive it (Theo, 2026-10-24: an
 * agent stopped at the person's request still shown as working).
 *
 * Its outcome is the `Status:` line of its hand-back (skills/step), read from its own transcript when the event
 * carries no text (main/handBack.ts); the event's outcome otherwise. The first event closes the run; a later one that
 * brings the hand-back a notification lacked fills it in: the two arrive in either order.
 */
export function closeRunTree(id: string, at: string, outcome: 'done' | 'failed' | 'stopped', last = ''): void {
  const d = open(dbPath())
  const row = d.prepare('select session, ended_at, summary from run where id = ?').get(id) as { session: string; ended_at: string | null; summary: string } | undefined
  if (!row) return
  // What it said last is its hand-back when it ended by itself; an agent stopped under way said nothing of the kind.
  let hb = parseHandBack(last)
  if (!hb.text && outcome !== 'stopped') hb = handBackOf(row.session, id) ?? hb
  const final = hb.status ?? outcome
  const text = hb.text.slice(0, 4000)
  if (!row.ended_at) d.prepare('update run set ended_at = ?, outcome = ?, summary = ? where id = ?').run(at, final, text, id)
  else if (!row.summary && text) d.prepare('update run set outcome = ?, summary = ? where id = ?').run(final, text, id)
  if (text && final === 'done') tickCommittedFrom(id, text)
  // Stopped or failed, it stops what it had sent. Handing back, it may leave an agent working in the background (2026-10-30:
  // an implementer « waiting on the builder's commit ») — that one ends on its own SubagentStop, or with the session.
  if (final !== 'stopped' && final !== 'failed') return
  const kids = d.prepare('select id from run where parent = ? and ended_at is null').all(id) as { id: string }[]
  for (const k of kids) closeRunTree(k.id, at, final === 'failed' ? 'failed' : 'stopped')
}

/**
 * An agent that had ended is written to again (SendMessage): it works again, its run open as it was started, until its next
 * end brings its new hand-back (2026-10-30: an implementer and its builder resumed this way worked unseen, « je ne vois
 * pas d'agent qui tourne »).
 */
export function reopenRun(id: string): void {
  open(dbPath()).prepare("update run set ended_at = null, outcome = '', summary = '' where id = ? and ended_at is not null").run(id)
}

/**
 * A builder's hand-back (the per-task agent `implement` sent until 2026-11-09) names its task and its commit ("Task: 2",
 * "Commit: b3e1b98 …"): the plan's "Committed" box of that task is ticked on it, the commit checked in the
 * mission's folder when that is the repository it worked in — the fact, not the lead's memory (2026-10-24: task 4
 * was still shown in progress after its commit).
 */
function tickCommittedFrom(runId: string, handBack: string): void {
  const d = open(dbPath())
  const r = d.prepare('select agent, ticket, mission, description from run where id = ?').get(runId) as { agent: string; ticket: string; mission: string; description: string } | undefined
  if (!r || r.agent !== 'builder' || !r.ticket) return
  const task = /^\s*(?:[-*]\s+)?\**Task\**:\**\s*(\d+)/im.exec(handBack)?.[1] ?? /\btask\s+(\d+)\b/i.exec(r.description)?.[1]
  const hash = /^\s*(?:[-*]\s+)?\**Commit\**:\**\s*`?([0-9a-f]{7,40})\b/im.exec(handBack)?.[1]
  if (!task || !hash) return
  const t = d.prepare('select plan from ticket where id = ?').get(r.ticket) as { plan: string } | undefined
  if (!t?.plan) return
  const folder = (d.prepare('select folder from mission where id = ?').get(r.mission) as { folder: string } | undefined)?.folder ?? ''
  const known = commitKnown(folder, hash)
  const out = tickBox(t.plan, task, 'committed', known ? hash : `${hash} (said by the builder, not seen in the mission's folder)`)
  if (out.result === 'ticked') d.prepare('update ticket set plan = ?, updated_at = ? where id = ?').run(out.plan, new Date().toISOString(), r.ticket)
}

/**
 * The hand-backs the events lost (every run closed without one from the evening of 2026-10-24), read from the
 * transcripts once Jarvis knows its base: the screen and `mission_read` show them again. A stopped run stays as it
 * is: what it said last isn't a hand-back.
 */
export function repairHandBacks(since: string): number {
  const d = open(dbPath())
  const rows = d
    .prepare("select id, session, outcome from run where ended_at is not null and summary = '' and outcome in ('done', 'failed', 'DONE') and started_at >= ?")
    .all(since) as { id: string; session: string; outcome: string }[]
  let n = 0
  for (const r of rows) {
    const hb = handBackOf(r.session, r.id)
    if (!hb) continue
    d.prepare('update run set outcome = ?, summary = ? where id = ?').run(hb.status ?? (r.outcome === 'failed' ? 'failed' : 'done'), hb.text.slice(0, 4000), r.id)
    n++
  }
  return n
}

/** Its brain's session no longer runs (Jarvis restarted, the conversation stopped): what it still had running stopped with it. */
/** A session's agents, by the call that launched them: those whose run ended (or not), for the screen (main/chat.ts). */
export function runCallsOf(session: string, ended: boolean): { id: string; outcome: string }[] {
  return open(dbPath()).prepare(`select id, outcome from run where session = ? and ended_at is ${ended ? 'not ' : ''}null`).all(session) as { id: string; outcome: string }[]
}

export function stopOrphanRuns(session: string, at: string): void {
  open(dbPath()).prepare("update run set ended_at = ?, outcome = 'stopped' where session = ? and ended_at is null").run(at, session)
}

/**
 * Jarvis starting: no agent outlives it — every session's Claude process was its child —, so whatever was still marked
 * running stopped then (2026-10-24: six planners shown as working for hours after a restart).
 */
export function stopAllOpenRuns(at: string): void {
  open(dbPath()).prepare("update run set ended_at = ?, outcome = 'stopped' where ended_at is null").run(at)
}

/** Whether the mission a ticket belongs to has an agent at work: none for a ticket out of a mission. */
export function openRunOfTicketMission(ticket: string): boolean {
  return !!open(dbPath())
    .prepare("select 1 from run join ticket on ticket.mission = run.mission where ticket.id = ? and ticket.mission <> '' and run.ended_at is null limit 1")
    .get(ticket)
}

/** A mission's runs, oldest first. */
export function runsOfMission(mission: string): RunRow[] {
  return open(dbPath()).prepare('select * from run where mission = ? order by started_at').all(mission) as RunRow[]
}

/** A mission's tickets, in their order. */
export function ticketsOfMission(mission: string): TicketRow[] {
  const d = open(dbPath())
  const demoOf = d.prepare(
    `select d.state, (select count(*) from demo_step s where s.demo = d.id and s.status = 'ok') as ok, (select count(*) from demo_step s where s.demo = d.id) as total
     from demo d where d.ticket = ? order by d.id desc limit 1`,
  )
  return withPrs(d.prepare('select * from ticket where mission = ? order by position').all(mission) as unknown as Omit<TicketRow, 'prs'>[]).map((x) => {
    const demo = demoOf.get(x.id) as { state: string; ok: number; total: number } | undefined
    return demo && demo.total > 0 ? { ...x, demo } : x
  })
}

/** A project's missions, the most recent first; not those the person deleted. */
export function missionsOf(project: string): MissionRow[] {
  return open(dbPath()).prepare('select * from mission where project = ? and deleted_at is null order by number desc').all(project) as MissionRow[]
}

/** Every mission's worktree, whatever the project: what holds each folder in Réglages › Dossiers (main/worktrees.ts). */
export function missionWorktrees(): { folder: string; number: number | null; title: string; status: string; project: string }[] {
  return open(dbPath()).prepare("select folder, number, title, status, project from mission where deleted_at is null and coalesce(folder, '') != ''").all() as { folder: string; number: number | null; title: string; status: string; project: string }[]
}

/** The missions at work, whatever the project: what the sentinel watches (main/sentinel.ts). */
export function runningMissions(): { id: string; session: string }[] {
  return open(dbPath()).prepare("select id, session from mission where status = 'running' and deleted_at is null").all() as { id: string; session: string }[]
}

/**
 * A mission deleted (a right click, shell/channelMenu.tsx): gone from every list, its tickets not shipped dropped with
 * why, its rows kept for the releases its tickets travelled in; its conversation no longer listed either.
 */
export function deleteMission(id: string, at: string): void {
  const d = open(dbPath())
  const m = d.prepare('select session from mission where id = ?').get(id) as { session: string } | undefined
  if (!m) return
  d.prepare('update mission set deleted_at = ?, updated_at = ? where id = ?').run(at, at, id)
  d.prepare("update ticket set status = 'dropped', drop_reason = 'mission deleted', updated_at = ? where mission = ? and status not in ('shipped', 'dropped')").run(at, id)
  d.prepare('delete from discussion where session = ?').run(m.session)
  d.prepare('delete from favorite where session = ?').run(m.session)
}

/** A discussion deleted (a right click): out of the list; its transcript stays where Claude keeps it. */
export function deleteDiscussion(session: string): void {
  open(dbPath()).prepare('delete from discussion where session = ?').run(session)
  open(dbPath()).prepare('delete from favorite where session = ?').run(session)
}

/** The favorite conversations' sessions, the first marked first. */
export function favoritesAll(): string[] {
  return (open(dbPath()).prepare('select session from favorite order by created_at, rowid').all() as { session: string }[]).map((r) => r.session)
}

/** A conversation marked a favorite, or no longer. */
export function setFavorite(session: string, on: boolean, at = new Date().toISOString()): void {
  const d = open(dbPath())
  if (on) d.prepare('insert or ignore into favorite (session, created_at) values (?, ?)').run(session, at)
  else d.prepare('delete from favorite where session = ?').run(session)
}

/** The tickets in production: their mission marked them shipped. */
export function shippedTickets(): string[] {
  return (open(dbPath()).prepare("select id from ticket where status = 'shipped'").all() as { id: string }[]).map((r) => r.id)
}

/** The mission a ticket belongs to: none for a ticket from before missions. */
export function missionOfTicket(ticket: string): MissionRow | null {
  return (open(dbPath()).prepare('select m.* from mission m join ticket t on t.mission = m.id where t.id = ?').get(ticket) as MissionRow | undefined) ?? null
}

/**
 * A mission's releases as its release agent declared them: its project's stages, retired ones included, and the
 * shipments carrying at least one of its tickets, each with all the tickets it carries.
 */
export function releasesOfMission(mission: string): { tickets: string[]; stages: ReleaseStage[]; shipments: ShipmentWithTickets[] } | null {
  const d = open(dbPath())
  const m = d.prepare('select project from mission where id = ?').get(mission) as { project: string } | undefined
  if (!m) return null
  const tickets = (d.prepare('select id from ticket where mission = ? order by position').all(mission) as { id: string }[]).map((t) => t.id)
  const stages = d.prepare('select * from release_stage where project = ? order by part, position, retired').all(m.project) as unknown as ReleaseStage[]
  const rows = d
    .prepare(
      `select distinct s.* from release_shipment s join release_shipment_ticket st on st.shipment = s.id join ticket t on t.id = st.ticket
       where t.mission = ? order by s.started_at`,
    )
    .all(mission) as unknown as (Omit<ReleaseShipment, 'links'> & { links: string; link: string })[]
  const carried = d.prepare('select ticket from release_shipment_ticket where shipment = ? order by ticket')
  const shipments = rows.map(({ link, links, ...s }) => ({
    ...s,
    links: shipmentLinksOf({ links, link }),
    tickets: (carried.all(s.id) as { ticket: string }[]).map((x) => x.ticket),
  }))
  return { tickets, stages, shipments }
}

/** A mission's shipments waiting on the person's yes (release_record, waiting_person): what makes a release wait an ask. */
export function gatesOfMission(mission: string): number {
  const r = open(dbPath())
    .prepare(
      `select count(distinct s.id) as n from release_shipment s join release_shipment_ticket st on st.shipment = s.id join ticket t on t.id = st.ticket
       where t.mission = ? and s.state = 'waiting_person'`,
    )
    .get(mission) as { n: number }
  return r.n
}

/** What a turn changed by git's count (main/repo.ts, `turnChanges`), by the message that began it. */
export type TurnFacts = { uuid: string; session: string; at: string; head: string; files: { path: string; additions: number; deletions: number }[] }

export function keepTurnFacts(f: TurnFacts): void {
  open(dbPath())
    .prepare('insert or replace into turn_facts (uuid, session, at, head, files) values (?, ?, ?, ?, ?)')
    .run(f.uuid, f.session, f.at, f.head, JSON.stringify(f.files))
}

/** A conversation's turns as git counted them, oldest first. */
export function turnFactsOf(session: string): TurnFacts[] {
  const rows = open(dbPath()).prepare('select uuid, session, at, head, files from turn_facts where session = ? order by at').all(session) as (Omit<TurnFacts, 'files'> & { files: string })[]
  return rows.map((r) => {
    let files: TurnFacts['files'] = []
    try {
      const parsed = JSON.parse(r.files) as unknown
      if (Array.isArray(parsed)) files = parsed as TurnFacts['files']
    } catch {
      /* an unreadable row: no files */
    }
    return { ...r, files }
  })
}

/**
 * When a project last shipped (ISO), by what its release agent recorded (release_record): the latest shipment that
 * reached its stage, whatever the mission. Null before the first. One query, for the project window's facts.
 */
export function lastShipmentOf(project: string): string | null {
  const r = open(dbPath())
    .prepare("select max(coalesce(ended_at, updated_at)) as at from release_shipment where project = ? and state = 'done'")
    .get(project) as { at: string | null } | undefined
  return r?.at || null
}

/**
 * A project's last delivery to the end of its track, for its overview (GLOSSARY.md, the screen): the latest shipment
 * done at the last stage of its part ("Production"), its stage's word, when, and the links its release agent
 * declared; and how many shipments are still on their way (running, or waiting on the person or the outside).
 */
export function deliveryOf(project: string): { last: { at: string; stage: string; part: string; links: ShipmentLink[] } | null; pending: number } {
  const d = open(dbPath())
  const row = d
    .prepare(
      `select s.*, coalesce(st.label, s.stage) as stage_label from release_shipment s
       left join release_stage st on st.project = s.project and st.part = s.part and st.key = s.stage
       where s.project = ? and s.state = 'done'
         and coalesce(st.position, 0) = (select coalesce(max(position), 0) from release_stage where project = s.project and part = s.part and retired = 0)
       order by coalesce(s.ended_at, s.updated_at) desc limit 1`,
    )
    .get(project) as { ended_at: string | null; updated_at: string; stage_label: string; part: string; links?: string; link?: string } | undefined
  const pending = d.prepare("select count(*) as n from release_shipment where project = ? and state in ('running', 'waiting_person', 'waiting_external')").get(project) as { n: number }
  return {
    last: row ? { at: row.ended_at || row.updated_at, stage: row.stage_label, part: row.part, links: shipmentLinksOf(row) } : null,
    pending: pending?.n ?? 0,
  }
}

/** The mission a session is the brain of, if the person turned its discussion into one. */
export function missionOfSession(session: string): MissionRow | null {
  return (open(dbPath()).prepare('select * from mission where session = ?').get(session) as MissionRow | undefined) ?? null
}

/** What the project's setup session declared (project_sketch), as JSON; '' before it does. */
export function projectSketch(path: string): string {
  const r = open(dbPath()).prepare('select sketch from project where path = ?').get(path) as { sketch?: string } | undefined
  return r?.sketch ?? ''
}

/** A setup's map set whole — a fresh one on its workflow, before its session declares anything: the last one's may no longer hold. */
export function setProjectSketch(path: string, json: string): void {
  open(dbPath()).prepare('update project set sketch = ? where path = ?').run(json, path)
}

export function declareProject(path: string, slug: string, name: string): void {
  open(dbPath())
    .prepare('insert or replace into project (path, slug, name, added_at) values (?, ?, ?, ?)')
    .run(path, slug, name, new Date().toISOString())
}

/** A project's secondary repositories: folders on this Mac, in the order they were attached. */
export function projectRepos(project: string): string[] {
  return (open(dbPath()).prepare('select path from project_repo where project = ? order by added_at, path').all(project) as { path: string }[]).map(
    (r) => r.path,
  )
}

/** The secondary repositories of a project, as a whole: what was there and isn't listed leaves. */
export function setProjectRepos(project: string, paths: string[]): void {
  const d = open(dbPath())
  d.prepare('delete from project_repo where project = ?').run(project)
  const at = new Date().toISOString()
  const add = d.prepare('insert or ignore into project_repo (project, path, added_at) values (?, ?, ?)')
  paths.filter((x) => x && x !== project).forEach((x, i) => add.run(project, x, `${at}#${String(i).padStart(3, '0')}`))
}

export function forgetProject(path: string): void {
  const d = open(dbPath())
  d.prepare('delete from project where path = ?').run(path)
  d.prepare('delete from project_repo where project = ?').run(path)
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

export type SessionRow = {
  id: string
  ticket: string
  phase: string
  started_at: string
  ended_at: string | null
  /** the directory it ran in — that is where Claude stored it */
  cwd: string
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

/** A discussion started fresh: it joins the history (its title is read from its transcript). */
export function recordDiscussion(session: string, project: string): void {
  open(dbPath()).prepare('insert or ignore into discussion (session, project, created_at) values (?, ?, ?)').run(session, project, new Date().toISOString())
}

/** Every discussion, newest first; `title` the one it was given, '' when its transcript's is shown. */
export function discussionsAll(): { session: string; project: string; created_at: string; title: string }[] {
  return open(dbPath()).prepare('select session, project, created_at, title from discussion order by created_at desc').all() as {
    session: string
    project: string
    created_at: string
    title: string
  }[]
}

/** A discussion renamed by the person (its row's title, as the conversation_title tool writes it). */
export function setDiscussionTitle(session: string, title: string): void {
  open(dbPath()).prepare('update discussion set title = ? where session = ?').run(title, session)
}

/** Requests a session left for Jarvis (a discussion asking to start a ticket, or to open the setup), not yet acted on. */
export function pendingScreenRequests(step: string): VerdictRow[] {
  return open(dbPath()).prepare('select * from verdict where step = ? and handled = 0 order by id').all(step) as VerdictRow[]
}

/** Jarvis's answer to a request a session waits on (a device started): the session reads it back. */
export function answerRequest(id: number, note: string): void {
  open(dbPath()).prepare("update verdict set verdict = 'answered', note = ?, handled = 1 where id = ?").run(note, id)
}

/** Jarvis acted on this row: it won't act on it twice. */
export function markVerdictHandled(id: number): void {
  open(dbPath()).prepare('update verdict set handled = 1 where id = ?').run(id)
}

type PrRow = { ticket: string; repo: string; number: number; url: string; state: string; ci: string; checks?: string; own: number }

const prOfRow = (r: PrRow): TicketPr => ({
  repo: r.repo,
  number: r.number,
  url: r.url,
  state: r.state as PrState | '',
  ci: r.ci as PrCi,
  checks: (() => {
    try {
      return JSON.parse(r.checks || '[]') as PrCheck[]
    } catch {
      return []
    }
  })(),
  own: r.own === 1,
})

/** Tickets read from the table, each with its PRs. */
function withPrs(rows: Omit<TicketRow, 'prs'>[]): TicketRow[] {
  if (rows.length === 0) return []
  const d = open(dbPath())
  const all = (
    rows.length === 1
      ? d.prepare('select * from pull_request where ticket = ? order by opened_at').all(rows[0].id)
      : d.prepare('select * from pull_request order by opened_at').all()
  ) as PrRow[]
  const by = new Map<string, TicketPr[]>()
  for (const r of all) by.set(r.ticket, [...(by.get(r.ticket) ?? []), prOfRow(r)])
  return rows.map((t) => ({ ...t, prs: by.get(t.id) ?? [] }))
}

/** A ticket, by its id. */
export function localTicket(id: string): TicketRow | null {
  const t = open(dbPath()).prepare('select * from ticket where id = ?').get(id) as Omit<TicketRow, 'prs'> | undefined
  return t ? withPrs([t])[0] : null
}

export function localTickets(): TicketRow[] {
  return withPrs(open(dbPath()).prepare('select * from ticket order by updated_at desc').all() as unknown as Omit<TicketRow, 'prs'>[])
}

// ── A ticket's web previews ─────────────────────────────────────────────────

export type Preview = { id: number; url: string; title: string; phase: string }

export function previews(ticket: string): Preview[] {
  return open(dbPath())
    .prepare('select id, url, title, phase from preview where ticket = ? order by id')
    .all(ticket) as Preview[]
}

// ── Figma: which account reads which file ───────────────────────────────────
//
// The links themselves are the project's, in its `jarvis.yaml` (main/figmaLinks.ts). `figma_file` holds only the links
// of before, until they are copied there.

/** The account chosen for each file, by its key. */
export function figmaFileAccounts(): Map<string, number> {
  const rows = open(dbPath()).prepare('select file, account from figma_file_account').all() as { file: string; account: number }[]
  return new Map(rows.map((r) => [r.file, r.account]))
}

/** The account that reads a file (by its key); null forgets the choice: the first account then reads it. */
export function setFigmaFileAccount(file: string, account: number | null): void {
  const db = open(dbPath())
  if (account === null) db.prepare('delete from figma_file_account where file = ?').run(file)
  else
    db.prepare('insert into figma_file_account (file, account, updated_at) values (?, ?, ?) on conflict(file) do update set account = excluded.account, updated_at = excluded.updated_at')
      .run(file, account, new Date().toISOString())
}

/** A link of before, in Jarvis's base, not yet copied into its project's `jarvis.yaml`. */
export type LegacyFigmaFile = { id: number; project: string; name: string; link: string; account: number | null }

export function legacyFigmaFiles(project?: string): LegacyFigmaFile[] {
  const db = open(dbPath())
  const sql = 'select id, project, name, link, account from figma_file'
  return (project === undefined ? db.prepare(`${sql} order by id`).all() : db.prepare(`${sql} where project = ? order by id`).all(project)) as LegacyFigmaFile[]
}

export function dropLegacyFigmaFile(id: number): void {
  open(dbPath()).prepare('delete from figma_file where id = ?').run(id)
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
 * connection, its MCP server and its variable. A file without a chosen
 * account is read by the first one (`accountOfLink`).
 */
export function addFigmaAccount(name: string): FigmaAccount[] {
  const clean = name.trim()
  if (!clean) throw new Error('Le compte a besoin d’un nom.')
  const db = open(dbPath())
  const rows = accountRows()
  const slug = accountSlug(clean, rows.map((r) => r.slug))
  db.prepare('insert into figma_account (name, slug, created_at) values (?, ?, ?)').run(clean, slug, new Date().toISOString())
  return figmaAccounts()
}

/** Remove an account and its token; its files go back to "no account" (the first one). */
export function removeFigmaAccount(id: number): FigmaAccount[] {
  const db = open(dbPath())
  db.prepare('delete from figma_account where id = ?').run(id)
  db.prepare('delete from figma_file_account where account = ?').run(id)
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

/** A PR's state read from GitHub — open, merged, closed — and its CI's. */
export function setPrState(url: string, state: string, ci: string, checks: PrCheck[]): void {
  open(dbPath()).prepare('update pull_request set state = ?, ci = ?, checks = ? where url = ?').run(state, ci, JSON.stringify(checks), url)
}

// ── A ticket's content ──────────────────────────────────────────────────────
//
// The ticket lives in the database, not in a file. The agent reaches it through
// Jarvis's MCP server, which makes its shape ENFORCEABLE. The `amendment`
// table, where the old phases added to the ticket, is no longer read.

// ── Jarvis on the phone (main/telegram.ts) ──────────────────────────────────

export type TelegramTopicRow = { key: string; session: string; thread: number; name: string; closed: boolean }

export function telegramTopics(): TelegramTopicRow[] {
  return (open(dbPath()).prepare('select key, session, thread, name, closed from telegram_topic order by created_at').all() as (Omit<TelegramTopicRow, 'closed'> & { closed: number })[]).map(
    (r) => ({ ...r, closed: r.closed === 1 }),
  )
}

export function saveTelegramTopic(t: TelegramTopicRow): void {
  open(dbPath())
    .prepare(
      `insert into telegram_topic (key, session, thread, name, closed, created_at) values (?, ?, ?, ?, ?, ?)
       on conflict(key) do update set session = excluded.session, thread = excluded.thread, name = excluded.name, closed = excluded.closed`,
    )
    .run(t.key, t.session, t.thread, t.name, t.closed ? 1 : 0, new Date().toISOString())
}

export function dropTelegramTopic(key: string): void {
  open(dbPath()).prepare('delete from telegram_topic where key = ?').run(key)
}

export function clearTelegramTopics(): void {
  open(dbPath()).exec('delete from telegram_topic')
}

/** The shipments waiting for the person's yes (a stage with a `person` gate): each with its session and its stage's name. */
export function shipmentsWaitingPerson(): { id: string; session: string; project: string; part: string; label: string }[] {
  return open(dbPath())
    .prepare(
      `select s.id, s.session, s.project, s.part, coalesce(st.label, s.stage) as label from release_shipment s
       left join release_stage st on st.project = s.project and st.part = s.part and st.key = s.stage
       where s.state = 'waiting_person' and s.session != '' order by s.started_at`,
    )
    .all() as { id: string; session: string; project: string; part: string; label: string }[]
}
