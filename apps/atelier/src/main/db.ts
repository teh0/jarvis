import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import type { Inventory } from '../shared/types.js'
import type {
  ProjectRow,
  TicketRow,
  TicketInput,
} from '../shared/entities.js'
import { isFigmaLink, nameFromLink, type FigmaFile } from '../shared/outils.js'

/**
 * Ce que la base garde : ce que l'app OBSERVE, et depuis le 2026-10-07 ce qu'elle
 * POSSÈDE — la vie d'un ticket avant qu'il n'arrive sur GitHub.
 *
 * Ce qu'elle ne garde pas : ce que le monde possède déjà — la config MCP dans les
 * dépôts, les secrets dans le trousseau, et le contenu d'un ticket, qui vit dans
 * son file. La base tient l'identité et l'état ; le text est sur le disque,
 * là où un agent l'écrit avec ses propres outils.
 */
let db: DatabaseSync | null = null

/**
 * Le schéma avance par pas numérotés, et SQLite retient où il en est dans
 * `pragma user_version`. Chaque pas ne isRunning qu'une fois, dans une
 * transaction : une base à moitié migrée n'existe pas.
 *
 * Pour addProject une column demain : un pas de plus au bout de la list. Jamais
 * de modification d'un pas déjà livré — les bases qui l'ont passé ne le
 * repasseront pas.
 */
const STEPS: { name: string; run: (d: DatabaseSync) => void }[] = [
  {
    // ⚠ Ce pas est LIVRÉ. Son SQL décrit ce que les bases existantes
    // contiennent, en français comme à l'époque. Le modifier ferait diverger
    // une base installée hier d'une base installée demain. Le pas 3 traduit.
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
    // Le code est passé à l'anglais ; le schéma suit, sans perdre une ligne.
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
    // Les deux axes d'état, décidés le 2026-10-07 : la PHASE technique est
    // rangée ici, la colonne du tableau s'en déduit. Un état qu'on stocke peut
    // mentir ; un état qu'on déduit d'un fait ne le peut pas.
    name: 'la phase du ticket, et ses attaches sur GitHub',
    run: (d) => {
      renameColumns(d, 'ticket', { state: 'phase' })
      d.exec("update ticket set phase = 'capture' where phase in ('draft', 'writing')")
      d.exec("update ticket set phase = 'plan'    where phase = 'ready'")
      // Ce qu'un ticket finit par porter sur GitHub. Vide jusqu'à sa PR.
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
    // Une session par phase, parce qu'on ne réinstruit pas une session reprise :
    // `systemPrompt.snapshot` lui rejoue son rôle d'origine. Les garder toutes
    // permet de rouvrir n'importe quelle phase, de relire ce qui a été dit, et
    // plus tard de montrer ce que chacune a coûté.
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
      // La session déjà rattachée au ticket était celle de la normalisation.
      d.exec(`
        insert or ignore into session (id, ticket, phase, started_at)
        select session, id, 'capture', created_at from ticket where session <> ''
      `)
    },
  },
  {
    // Le vocabulaire des phases prend les mots de Theo : normalisation, plan,
    // implémentation, relecture.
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
      // Le dossier de travail isolé d'un ticket, créé au passage au plan. Vide
      // tant qu'il n'existe pas : le ticket travaille alors dans le dépôt même.
      addColumn(d, 'ticket', 'worktree', "text not null default ''")
    },
  },
  {
    name: 'le contenu du ticket passe en base',
    run: (d) => {
      // Le ticket et le plan étaient des fichiers Markdown, pour que l'agent les
      // écrive avec ses outils natifs. Ils passent en base, et l'agent y accède
      // par un serveur MCP à nous : l'amendement cesse d'être une consigne qu'on
      // espère suivie pour devenir une opération que le serveur impose.
      addColumn(d, 'ticket', 'body', "text not null default ''")
      addColumn(d, 'ticket', 'plan', "text not null default ''")
      // Ce qui a été ajouté APRÈS coup, et par qui. Le corps d'origine ne se
      // réécrit pas : c'est ce qui permet de relire un ticket en distinguant ce
      // qui était spécifié de ce qui a été rattrapé en route.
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
      // « En fabrication » ne peut pas se déduire de la phase : un ticket validé
      // peut REVENIR en normalisation pour être réécrit, et il doit rester sur le
      // tableau. Ce qui le distingue, c'est d'avoir été validé une fois.
      // Les tickets d'avant existent déjà : ils sont validés.
      addColumn(d, 'ticket', 'valide', 'integer not null default 1')
    },
  },
  {
    name: "le dossier de travail d'une session",
    run: (d) => {
      // Une session est enregistrée par Claude SOUS LE DOSSIER où elle a tourné.
      // La normalisation démarre avant que le worktree existe, donc dans le
      // dépôt ; la reprendre depuis le worktree ne la retrouverait pas. On garde
      // donc son dossier avec elle.
      addColumn(d, 'session', 'cwd', "text not null default ''")
    },
  },
  {
    name: 'la demande d\'origine, gardée pour plus tard',
    run: (d) => {
      // On capture une demande quand elle arrive et on la normalise quand on a
      // le temps. Elle attend ici jusqu'à ce qu'une session parte avec.
      addColumn(d, 'ticket', 'demande', "text not null default ''")
    },
  },
  {
    name: 'le calibre du ticket',
    run: (d) => {
      // La taille de la demande, décidée à la normalisation et ANNONCÉE à
      // l'utilisateur. Sans elle, un `null` mal placé et une refonte traversent
      // les quatre mêmes phases, et le plan d'un ticket d'une ligne coûte une
      // fenêtre entière pour dire « change cette ligne ».
      // Vide tant qu'une session ne l'a pas posé : les tickets d'avant n'ont
      // pas de calibre, et on ne leur en invente pas un.
      addColumn(d, 'ticket', 'calibre', "text not null default ''")
    },
  },
  {
    name: 'les aperçus web d\'un ticket',
    run: (d) => {
      // Un agent qui lance un serveur local n'a aucun moyen de nous le montrer :
      // il écrit « c'est sur http://localhost:8080 » dans un terminal et il faut
      // aller ouvrir un navigateur à côté. Une ligne ici, et ça devient un onglet
      // à côté du ticket et du plan.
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
      // « Normalisation » nommait un travail en cours ; on ne savait pas en
      // regardant une colonne si ses tickets travaillaient ou attendaient.
      // « Prêt à planifier » ne laisse aucun doute. Et « fait » devient « prêt
      // à livrer », qui est la vérité : le code est écrit et relu, il n'est pas
      // encore chez les gens.
      d.exec("update ticket set phase = 'brut' where phase = 'normalize'")
      d.exec("update ticket set phase = 'deploy' where phase = 'done'")
      d.exec("update session set phase = 'brut' where phase = 'normalize'")
      d.exec("update session set phase = 'deploy' where phase = 'done'")
      d.exec("update amendment set phase = 'brut' where phase = 'normalize'")
      // Le calibre décidait du chemin : un ticket « petit » sautait la découpe.
      // Tout le monde a un plan maintenant, et l'implémentation se déroule d'un
      // trait quelle que soit sa taille. La colonne reste, vidée de son sens.
      d.exec("update ticket set calibre = ''")
    },
  },
  {
    name: 'le workflow qui porte le ticket',
    run: (d) => {
      // Le nom de la fiche de workflow lancée sur le ticket (décision 011).
      // Nul tant que personne ne l'a lancé : un ticket d'avant, ou un ticket
      // encore à faire, n'a pas de workflow, et on ne lui en invente pas un.
      addColumn(d, 'ticket', 'workflow', 'text')
    },
  },
  {
    name: 'la mise au propre, puis le workflow',
    run: (d) => {
      // Le flux n'a plus que deux temps : la mise au propre (« brut »), puis le
      // workflow de la fiche. Les phases que l'atelier imposait après — plan,
      // implémentation, relecture, livraison — reviennent toutes à « prêt » :
      // mis au propre, le ticket attend son workflow. Les sessions de ces
      // phases restent en base, comme historique.
      d.exec("update ticket set phase = 'pret' where phase <> 'brut'")
    },
  },
  {
    name: 'les documents du workflow, gardés en base, toutes versions',
    run: (d) => {
      // Ce que l'atelier garde d'un ticket — son plan, son journal, sa spec —
      // vivait en copie sur le disque, une seule version. Il vit ici, une ligne
      // par version : on veut voir le plan évoluer, et une base se déplace
      // plus facilement qu'un dossier. Le chemin est relatif au dossier de
      // travail : le même fichier garde le même nom d'un worktree à l'autre.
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
      // L'identifiant court d'un ticket (« BAS-12 »), comme ENG-123 chez
      // Linear : on le dit, on le tape dans ⌘K, on le retrouve dans une
      // branche. Le préfixe se dérive du nom du projet à l'affichage ; seul le
      // numéro est gardé, et il ne change jamais. Les tickets existants sont
      // numérotés dans l'ordre de leur création, projet par projet.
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
      // La fiche d'un projet (décision 012) : ce que l'IA doit savoir pour le
      // lancer, y entrer, le vérifier et ne pas l'abîmer. Un seul champ fixe,
      // `voir`, parce que l'atelier ouvre le panneau qui va avec ; le reste est
      // du texte libre (décision 014). Aucun secret : elle dit où le trouver.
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
      // Une démo par tentative (décision 015). La file vit ici : elle survit à
      // un redémarrage de l'atelier.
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
      // La démo part d'elle-même pour les workflows lancés à partir d'ici.
      // Ceux d'avant ne s'en voient pas imposer une au redémarrage : on la
      // lance à la main (« Lancer la démo maintenant »).
      d.prepare("insert or ignore into setting (key, value) values ('demo_depuis', ?)").run(
        new Date().toISOString(),
      )
    },
  },
  {
    name: 'les fichiers Figma d’un projet, et le lien Figma d’un ticket',
    run: (d) => {
      // Un champ fixe, parce que l'atelier s'en sert lui-même : il ouvre
      // l'onglet Figma dessus (décision 014). Ils vivent avec la fiche projet,
      // un projet en a autant qu'il faut.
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
      // L'écran précis d'un ticket (la frame de la feature) : l'onglet Figma
      // s'ouvre dessus, et l'agent sait quelle maquette suivre.
      addColumn(d, 'ticket', 'figma', "text not null default ''")
    },
  },
  {
    // La PR d'un ticket (décision 015) : son numéro va dans `pr`, posée dès la
    // première migration ; son lien et son dernier état relu sur GitHub ici.
    // Un ticket qui a sa PR sort du tableau, dans le groupe « Livrés ».
    name: 'le lien et l’état de la PR d’un ticket',
    run: (d) => {
      addColumn(d, 'ticket', 'pr_url', "text not null default ''")
      addColumn(d, 'ticket', 'pr_etat', "text not null default ''")
    },
  },
  {
    // « Ne jamais toucher » devient « Garde-fous » : ce qu'aucun agent ne fait,
    // celui qui livre compris. L'ancien nom faisait croire à une liste de
    // fichiers, et contredisait la livraison. Ce qui est écrit est gardé.
    name: 'les garde-fous de la fiche projet',
    run: (d) => renameColumns(d, 'fiche_projet', { jamais: 'garde_fous' }),
  },
  {
    // L'image qu'on a choisie pour un projet. Sans elle, l'atelier prend
    // l'icône de l'app dans le dépôt (main/iconeProjet.ts) : rien à garder.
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
    // Comment ce projet part en prod, en texte libre comme le reste de la
    // fiche : chaque projet définit ce qu'est une livraison, l'atelier n'impose
    // aucune règle (décisions de .scratch/livraison).
    name: 'le champ Livraison de la fiche projet',
    run: (d) => addColumn(d, 'fiche_projet', 'livraison', "text not null default ''"),
  },
  {
    // L'état de la CI d'une PR, relu avec son état : « À livrer » dit si elle
    // peut partir (une CI rouge empêche de la livrer).
    name: 'la CI de la PR d’un ticket',
    run: (d) => addColumn(d, 'ticket', 'pr_ci', "text not null default ''"),
  },
  {
    // Rien ne change dans une fiche sans l'accord de Theo, et ce qui change se
    // garde : un champ, l'avant, l'après, qui l'a proposé et pourquoi. On
    // revient en arrière par une ligne de plus, jamais en réécrivant celles-ci.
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
    // Une livraison : un lot de tickets d'un projet, mis en prod ensemble par
    // une session neuve qui suit le champ Livraison de la fiche. « T'attend »
    // se lit à ses questions ; ici, en cours, faite ou échouée.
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
]

/** Le nom de chaque pas, dans l'ordre : un test rejoue un pas par son nom. */
export const STEP_NAMES = STEPS.map((s) => s.name)

const tableNames = (d: DatabaseSync): string[] =>
  (d.prepare("select name from sqlite_master where type='table'").all() as { name: string }[]).map(
    (t) => t.name,
  )

const columnNames = (d: DatabaseSync, table: string): string[] =>
  (d.prepare(`pragma table_info(${table})`).all() as { name: string }[]).map((c) => c.name)

/** Renomme une table si elle porte encore l'ancien nom. */
function renameTable(d: DatabaseSync, from: string, to: string): void {
  const present = tableNames(d)
  if (!present.includes(from) || present.includes(to)) return
  d.exec(`alter table ${from} rename to ${to}`)
}

/** Renomme des colonnes, en sautant celles qui sont déjà au bon nom. */
function renameColumns(d: DatabaseSync, table: string, pairs: Record<string, string>): void {
  if (!tableNames(d).includes(table)) return
  const present = columnNames(d, table)
  for (const [from, to] of Object.entries(pairs))
    if (present.includes(from) && !present.includes(to))
      d.exec(`alter table ${table} rename column ${from} to ${to}`)
}

/** Ajoute une column si elle manque. Vérifié, pas tenté puis rattrapé. */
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

/** Range un relevé et rend ce qui a changé depuis le précédent. */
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

  return { before: previous?.exposed ?? null, after: after }
}

export function dbPath(): string {
  // posé par le processus principal au démarrage (app.getPath('userData'))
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
  open(dbPath()).prepare('delete from project where path = ?').run(path)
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
      // Le numéro se pose à l'insertion, jamais à la mise à jour : un ticket
      // garde le sien toute sa vie.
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
 * Met à jour ce qui se lit dans le brouillon — titre et critères — SANS toucher
 * à la phase. Une écriture de l'agent ne doit jamais faire reculer un ticket
 * qu'on a déjà promu.
 */
export function touchTicket(
  id: string,
  title: string,
  done: number,
  total: number,
): void {
  /* UN TITRE VIDE N'EN EST PAS UN. L'écran tire le titre du corps du ticket ;
     tant que la mise au propre n'a pas écrit, ce corps est vide — et fermer la
     vue rangeait alors ce vide par-dessus le titre qu'on venait de saisir. La
     règle tient ici plutôt qu'à chaque appel : il y en a trois, et le prochain
     oublierait. */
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
  /** le dossier où elle a tourné — c'est là que Claude l'a enregistrée */
  cwd: string
}

/** Enregistre une session au moment où elle démarre, sous sa phase. */
export function openSession(id: string, ticket: string, phase: string, cwd = ''): void {
  open(dbPath())
    .prepare(
      // La phase d'une session ne change JAMAIS : son rôle est enregistré au
      // premier lancement (`systemPrompt.snapshot`), donc une session de
      // normalisation reste une session de normalisation même si on l'ouvre
      // depuis l'écran de plan. La réétiqueter la ferait reprendre sous une
      // phase qui n'est pas la sienne, et continuer son ancien métier.
      // Rouvrir une session close la remet en vie, en revanche.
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

/** Les sessions d'un ticket, de la plus ancienne à la plus récente. */
export function sessionsOf(ticket: string): SessionRow[] {
  return open(dbPath())
    .prepare('select * from session where ticket = ? order by started_at')
    .all(ticket) as SessionRow[]
}

/** La dernière session d'une phase donnée, s'il y en a une. */
export function sessionFor(ticket: string, phase: string): SessionRow | null {
  return (open(dbPath())
    .prepare('select * from session where ticket = ? and phase = ? order by started_at desc limit 1')
    .get(ticket, phase) ?? null) as SessionRow | null
}

/** La session rattachée à un ticket. Posée au lancement, gardée après coup. */
/** Le worktree et la branche d'un ticket, posés au passage au plan. */
export function setTicketWorktree(id: string, worktree: string, branch: string): void {
  open(dbPath())
    .prepare('update ticket set worktree = ?, branch = ?, updated_at = ? where id = ?')
    .run(worktree, branch, new Date().toISOString(), id)
}

/** Le workflow lancé sur un ticket : le nom de sa fiche. */
export function setTicketType(id: string, type: 'bug' | 'feature'): void {
  open(dbPath())
    .prepare('update ticket set type = ?, updated_at = ? where id = ?')
    .run(type, new Date().toISOString(), id)
}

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

/** La demande d'origine d'un ticket, posée à sa création. */
export function setRequest(id: string, request: string): void {
  open(dbPath())
    .prepare('update ticket set request = ?, updated_at = ? where id = ?')
    .run(request, new Date().toISOString(), id)
}

/** Elle est CONSOMMÉE au premier lancement : une demande ne se renvoie pas deux fois. */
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

/** Un ticket, par son identifiant. */
/**
 * Oublier la session d'une phase, pour en ouvrir une NEUVE.
 *
 * Un prompt système est figé au démarrage et rejoué à chaque reprise : une
 * session ne change jamais de métier, même quand on corrige son rôle. Pour
 * qu'une consigne nouvelle l'atteigne, il n'y a pas d'autre moyen que de
 * recommencer. La transcription reste sur le disque — elle n'est pas à nous.
 */
export function forgetSession(ticket: string, phase: string): void {
  open(dbPath()).prepare('delete from session where ticket = ? and phase = ?').run(ticket, phase)
}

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

// ── Les aperçus web d'un ticket ─────────────────────────────────────────────

export type Preview = { id: number; url: string; title: string; phase: string }

export function previews(ticket: string): Preview[] {
  return open(dbPath())
    .prepare('select id, url, title, phase from preview where ticket = ? order by id')
    .all(ticket) as Preview[]
}

/** Ouvrir un aperçu. La même URL deux fois ne fait qu'un onglet. */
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

// ── Figma : les fichiers d'un projet, l'écran d'un ticket ───────────────────

export function figmaFiles(project: string): FigmaFile[] {
  return open(dbPath())
    .prepare('select id, project, name, link, added_at from figma_file where project = ? order by id')
    .all(project) as FigmaFile[]
}

/** Lier un fichier Figma à un projet. Le même lien deux fois n'en fait qu'un. */
export function addFigmaFile(project: string, name: string, link: string): FigmaFile[] {
  const db = open(dbPath())
  const trimmed = link.trim()
  if (!isFigmaLink(trimmed)) throw new Error("Ce n'est pas un lien Figma.")
  const existing = db.prepare('select id from figma_file where project = ? and link = ?').get(project, trimmed)
  if (!existing)
    db.prepare('insert into figma_file (project, name, link, added_at) values (?, ?, ?, ?)').run(
      project,
      name.trim() || nameFromLink(trimmed),
      trimmed,
      new Date().toISOString(),
    )
  return figmaFiles(project)
}

export function removeFigmaFile(id: number): void {
  open(dbPath()).prepare('delete from figma_file where id = ?').run(id)
}

/** Le lien Figma d'un ticket ; vide pour l'effacer. */
/** Range la PR d'un ticket : numéro, lien, et l'état que GitHub en dit. */
export function setTicketPR(id: string, prNumber: number, url: string, state: string): void {
  open(dbPath())
    .prepare('update ticket set pr = ?, pr_url = ?, pr_state = ?, updated_at = ? where id = ?')
    .run(prNumber, url, state, new Date().toISOString(), id)
}

/** L'état d'une PR relu sur GitHub — ouverte, fusionnée, fermée — et celui de sa CI. */
export function setPRState(id: string, state: string, ci: string): void {
  open(dbPath()).prepare('update ticket set pr_state = ?, pr_ci = ? where id = ?').run(state, ci, id)
}

export function setTicketFigma(id: string, link: string): void {
  const trimmed = link.trim()
  if (trimmed !== '' && !isFigmaLink(trimmed)) throw new Error("Ce n'est pas un lien Figma.")
  open(dbPath())
    .prepare('update ticket set figma = ?, updated_at = ? where id = ?')
    .run(trimmed, new Date().toISOString(), id)
}

// ── Le contenu d'un ticket ──────────────────────────────────────────────────
//
// Le ticket vit en base, pas dans un fichier. L'agent y accède par le serveur
// MCP de l'atelier, ce qui rend sa forme OPPOSABLE. Les amendements sont ce que
// les anciennes phases ont ajouté en route : plus rien n'en écrit, ceux d'avant
// restent lisibles sous le ticket.

export type Amendment = {
  id: number
  ticket: string
  target: string
  phase: string
  session: string
  text: string
  written_at: string
}

/** Écrit le corps du ticket : la mise au propre, ou l'humain à la main. */
export function writeBody(id: string, body: string, title: string): void {
  open(dbPath())
    .prepare('update ticket set body = ?, title = ?, updated_at = ? where id = ?')
    .run(body, title, new Date().toISOString(), id)
}

/** Les découvertes ajoutées au ticket en route, de la plus ancienne à la plus récente. */
export function amendments(ticket: string): Amendment[] {
  return open(dbPath())
    .prepare("select * from amendment where ticket = ? and target = 'ticket' order by id")
    .all(ticket) as Amendment[]
}
