import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// Skills are looked up under ~/.claude: irrelevant here, and slow.
vi.mock('./skills.js', () => ({ skillInstalled: () => false }))

import { addedScope, findRepos, folderTree, initRepo, pickedFolder, read, scopePath, scopes } from './projects.js'
import { checkedByDefault } from '../shared/stacks.js'

/** Lays down a test tree: each key is a file path, each value its content. */
function tree(files: Record<string, string | object>): string {
  const root = mkdtempSync(join(tmpdir(), 'atelier-projects-'))
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    if (path.endsWith('/')) {
      mkdirSync(full, { recursive: true })
      continue
    }
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, typeof content === 'string' ? content : JSON.stringify(content))
  }
  return root
}

const repo = (path: string): Record<string, string> => ({ [`${path}/.git/HEAD`]: 'ref: refs/heads/main\n' })

describe('findRepos', () => {
  it('finds repos four levels under the root, like ~/Sites/les-ignobles/clients/<client>/<repo>', () => {
    const root = tree({
      ...repo('les-ignobles/clients/basta/basta'),
      ...repo('les-ignobles/clients/pol/pol'),
      ...repo('les-ignobles/clients/fitness-camp/fitnesscamp-app'),
      ...repo('les-ignobles/clients/lp/lp-website'),
      ...repo('les-ignobles/internal/appwin-v2'),
    })
    expect(findRepos(root).map((r) => r.slice(root.length + 1)).sort()).toEqual([
      'les-ignobles/clients/basta/basta',
      'les-ignobles/clients/fitness-camp/fitnesscamp-app',
      'les-ignobles/clients/lp/lp-website',
      'les-ignobles/clients/pol/pol',
      'les-ignobles/internal/appwin-v2',
    ])
  })

  it('finds a repo nested in another one, as a repo of its own', () => {
    const root = tree({
      ...repo('clients/artisans-et-vous'),
      ...repo('clients/artisans-et-vous/craftsman-app'),
      'clients/artisans-et-vous/craftman-backend/firebase.json': '{}',
    })
    expect(findRepos(root).map((r) => r.slice(root.length + 1)).sort()).toEqual([
      'clients/artisans-et-vous',
      'clients/artisans-et-vous/craftsman-app',
    ])
  })

  it('does not descend into dependency or build folders', () => {
    const root = tree({
      ...repo('app'),
      ...repo('app/node_modules/some-lib'),
      ...repo('app/ios/Pods/SomePod'),
      ...repo('app/vendor/laravel/framework'),
      ...repo('app/build/cache'),
      ...repo('app/.venv/src/pkg'),
    })
    expect(findRepos(root)).toEqual([join(root, 'app')])
  })

  it('stops at a reasonable depth', () => {
    const root = tree(repo('a/b/c/d/e/f/g/too-deep'))
    expect(findRepos(root)).toEqual([])
  })
})

describe('scopes: nested repos', () => {
  it('does not take a nested repo for a scope of its parent', () => {
    const root = tree({
      ...repo('.'),
      ...repo('craftsman-app'),
      'craftsman-app/pubspec.yaml': 'name: craftsman',
      'craftsman-app/lib/main.dart': '',
      'craftman-backend/firebase.json': '{}',
    })
    expect(scopes(root).map((s) => s.path)).toEqual(['craftman-backend/'])
  })
})

/** A scope summed up in one line: path, stacks with their evidence, kind. */
const summary = (root: string): string[] =>
  scopes(root).map(
    (s) =>
      `${s.path} ${s.stacks.map((h) => `${h.stack} (${h.evidence})`).join(' + ')} ${s.kind}` +
      (s.kindEvidence ? ` (${s.kindEvidence})` : ''),
  )

const nextApp = { scripts: { dev: 'next dev' }, dependencies: { next: '15' } }

describe('scopes: the studio repos', () => {
  it('basta stays exactly right', () => {
    const root = tree({
      'app/pubspec.yaml': 'name: basta',
      'app/lib/main.dart': '',
      'app/firebase.json': '{}',
      'backend/CLAUDE.md': '',
      'backend/firebase/firebase.json': '{}',
      'backend/firebase/functions/package.json': { dependencies: { 'firebase-functions': '6', express: '4' } },
      'backend/supabase/functions/hello/index.ts': '',
      'bo/package.json': nextApp,
      'package.json': { devDependencies: { turbo: '2' } },
    })
    expect(summary(root)).toEqual([
      'app/ Flutter (pubspec.yaml) app',
      'backend/firebase/ Firebase (firebase.json) app',
      'backend/supabase/ Supabase (functions/ (Edge Functions)) app',
      'bo/ Next.js (next dans package.json) app',
    ])
  })

  it('basta-app: a Flutter app at the root, its platform folders are not scopes', () => {
    const root = tree({
      'pubspec.yaml': 'name: basta',
      'lib/main.dart': '',
      'firebase.json': '{}',
      'macos/Runner.xcodeproj/project.pbxproj': '',
      'windows/CMakeLists.txt': '',
      'ios/Runner.xcodeproj/project.pbxproj': '',
      'android/build.gradle': '',
    })
    expect(summary(root)).toEqual(['. Flutter (pubspec.yaml) app'])
  })

  it('pol: Next before Express, labs as a tool, Kubernetes manifests, vendor ignored', () => {
    const root = tree({
      'apps/docs/package.json': { scripts: { dev: 'next dev' }, dependencies: { next: '15', express: '4' } },
      'apps/mobile/pubspec.yaml': 'name: pol',
      'apps/mobile/lib/main.dart': '',
      'services/package.json': { scripts: { start: 'nest start' }, dependencies: { '@nestjs/core': '10' } },
      'labs/pretty-titles/package.json': { scripts: { gold: 'x', eval: 'y' } },
      'infra/k8s/namespace.yaml': 'kind: Namespace',
      'vendor/swagger-api/swagger-ui/package.json': { main: 'index.js' },
    })
    expect(summary(root)).toEqual([
      'apps/docs/ Next.js (next dans package.json) app',
      'apps/mobile/ Flutter (pubspec.yaml) app',
      'infra/k8s/ Kubernetes (k8s/) app',
      'labs/pretty-titles/ TypeScript (package.json) tool (rangé sous labs/)',
      'services/ NestJS (@nestjs/core dans package.json) app',
    ])
  })

  it('pol-api is Laravel, its vendor folder is not a scope', () => {
    const root = tree({
      'composer.json': '{}',
      artisan: '',
      'package.json': { devDependencies: { 'laravel-mix': '6' } },
      'vendor/swagger-api/swagger-ui/package.json': { main: 'index.js' },
    })
    expect(summary(root)).toEqual(['. Laravel (artisan) app'])
  })

  it('pol-ia is Python, its venv is not explored', () => {
    const root = tree({
      'requirements.txt': 'fastapi',
      'main.py': '',
      'venv/lib/site-packages/x/package.json': {},
    })
    expect(summary(root)).toEqual(['. Python (requirements.txt) app'])
  })

  it('a pyproject.toml is Python too', () => {
    expect(summary(tree({ 'pyproject.toml': '' }))).toEqual(['. Python (pyproject.toml) app'])
  })

  it('pol-internal and lp-website are Nuxt', () => {
    const root = tree({ 'package.json': { scripts: { dev: 'nuxt dev' }, dependencies: { nuxt: '3' } } })
    expect(summary(root)).toEqual(['. Nuxt (nuxt dans package.json) app'])
  })

  it('lp-redirect and pol-api-circum are Node servers, not plain TypeScript', () => {
    const root = tree({ 'package.json': { main: 'index.js', scripts: { start: 'node .' }, dependencies: { express: '4' } } })
    expect(summary(root)).toEqual(['. Node.js (express dans package.json) app'])
  })

  it('fitnesscamp-backend: AdonisJS next to Firebase and Supabase', () => {
    const root = tree({
      'adonis/package.json': { scripts: { dev: 'node ace serve' }, dependencies: { '@adonisjs/core': '6' } },
      'firebase/firebase.json': '{}',
      'supabase/config.toml': '',
    })
    expect(summary(root)).toEqual([
      'adonis/ AdonisJS (@adonisjs/core dans package.json) app',
      'firebase/ Firebase (firebase.json) app',
      'supabase/ Supabase (config.toml) app',
    ])
  })

  it('echo: Expo app, erd as a tool, packages/business as a library', () => {
    const root = tree({
      'package.json': { devDependencies: { turbo: '2' } },
      'apps/mobile/package.json': {
        main: 'expo-router/entry',
        scripts: { dev: 'expo start' },
        dependencies: { expo: '52', 'react-native': '0.76' },
      },
      'apps/backoffice/package.json': nextApp,
      'erd/package.json': { scripts: { dev: 'serve' } },
      'packages/business/package.json': {
        main: './dist/index.js',
        types: './dist/index.d.ts',
        scripts: { build: 'tsc' },
        dependencies: { firebase: '11' },
      },
    })
    expect(summary(root)).toEqual([
      'apps/backoffice/ Next.js (next dans package.json) app',
      'apps/mobile/ Expo (expo dans package.json) app',
      'erd/ TypeScript (package.json) tool (rangé sous erd/)',
      'packages/business/ TypeScript (package.json) library (rangé sous packages/)',
    ])
  })

  it('craftman-backend: Firebase and Supabase in one folder both come out', () => {
    const root = tree({
      'craftman-backend/supabase/config.toml': '',
      'craftman-backend/firebase.json': '{}',
      'craftman-backend/functions/package.json': { dependencies: { 'firebase-functions': '6' } },
    })
    expect(summary(root)).toEqual([
      'craftman-backend/ Supabase (supabase/config.toml) + Firebase (firebase.json) app',
    ])
  })

  it('appwin-v2: libraries, SDKs and examples are told apart', () => {
    const root = tree({
      'package.json': { devDependencies: { turbo: '2' } },
      'apps/web/package.json': nextApp,
      'apps/mail-inbound/package.json': { scripts: { dev: 'tsx watch' }, dependencies: { 'smtp-server': '3' } },
      'packages/ui/package.json': { exports: { '.': './src/index.ts' }, scripts: { typecheck: 'tsc' } },
      'packages/service-kit/package.json': { main: 'dist/index.js', dependencies: { '@nestjs/core': '10' } },
      'sdk/appwin-flutter/appwin_core/pubspec.yaml': 'name: appwin_core',
      'sdk/appwin-web/package.json': { main: './dist/index.cjs', scripts: { dev: 'tsup --watch' } },
      'sdk/appwin-react-native/package.json': { main: 'lib/index.js', peerDependencies: { 'react-native': '*' } },
      'sdk/appwin-react-native/appwin-react-native.podspec': '',
      'sdk/appwin-android/settings.gradle.kts': '',
      'sdk/appwin-android/build.gradle.kts': '',
      'sdk/appwin-android/appwin-core/build.gradle.kts': '',
      'sdk/appwin-ios/Package.swift': '',
      'sdk/appwin-ios/AppwinCore.podspec': '',
      'sdk/examples/showcase-flutter/pubspec.yaml': 'name: showcase',
      'sdk/examples/showcase-flutter/lib/main.dart': '',
      'sdk/examples/showcase-react-native/package.json': {
        scripts: { start: 'react-native start' },
        dependencies: { 'react-native': '0.76' },
      },
      'sdk/examples/showcase-android/settings.gradle.kts': '',
      'sdk/examples/showcase-ios/AppwinShowcase.xcodeproj/project.pbxproj': '',
    })
    expect(summary(root)).toEqual([
      'apps/mail-inbound/ TypeScript (package.json) app',
      'apps/web/ Next.js (next dans package.json) app',
      'packages/service-kit/ NestJS (@nestjs/core dans package.json) library (rangé sous packages/)',
      'packages/ui/ TypeScript (package.json) library (rangé sous packages/)',
      'sdk/appwin-android/ Android (settings.gradle.kts) library (rangé sous sdk/)',
      'sdk/appwin-flutter/appwin_core/ Flutter (pubspec.yaml) library (pubspec.yaml sans lib/main.dart)',
      'sdk/appwin-ios/ iOS (Package.swift) library (rangé sous sdk/)',
      'sdk/appwin-react-native/ React Native (react-native dans package.json) library (rangé sous sdk/)',
      'sdk/appwin-web/ TypeScript (package.json) library (rangé sous sdk/)',
      'sdk/examples/showcase-android/ Android (settings.gradle.kts) example (rangé sous examples/)',
      'sdk/examples/showcase-flutter/ Flutter (pubspec.yaml) example (rangé sous examples/)',
      'sdk/examples/showcase-ios/ iOS (AppwinShowcase.xcodeproj) example (rangé sous examples/)',
      'sdk/examples/showcase-react-native/ React Native (react-native dans package.json) example (rangé sous examples/)',
    ])
  })

  it('a package with an entry point and neither dev nor start is a library, wherever it lives', () => {
    const root = tree({
      'shared/package.json': { main: 'index.js', scripts: { build: 'tsc' } },
      'web/package.json': nextApp,
    })
    expect(summary(root)).toEqual([
      'shared/ TypeScript (package.json) library (main dans package.json, ni dev ni start)',
      'web/ Next.js (next dans package.json) app',
    ])
  })

  it('appwin-infra: Terraform and Kubernetes', () => {
    const root = tree({
      'terraform/providers.tf': '',
      'terraform/main.tf': '',
      'k8s/base/kustomization.yaml': '',
      'docs/README.md': '',
    })
    expect(summary(root)).toEqual(['k8s/ Kubernetes (k8s/) app', 'terraform/ Terraform (main.tf) app'])
  })
})

describe('checkedByDefault', () => {
  it('leaves tools and examples unchecked, apps and libraries checked', () => {
    const root = tree({
      'apps/web/package.json': nextApp,
      'packages/ui/package.json': { main: 'index.js' },
      'labs/x/package.json': {},
      'examples/demo/package.json': nextApp,
    })
    expect(scopes(root).map((s) => [s.path, checkedByDefault(s)])).toEqual([
      ['apps/web/', true],
      ['examples/demo/', false],
      ['labs/x/', false],
      ['packages/ui/', true],
    ])
  })
})

const folder = (): string => mkdtempSync(join(tmpdir(), 'atelier-projects-'))

describe('a folder added by hand', () => {
  it('is a path inside the project, never outside nor the project itself', () => {
    expect(scopePath('/p', '/p/apps/admin')).toBe('apps/admin/')
    expect(scopePath('/p', '/p')).toBeNull()
    expect(scopePath('/p', '/other')).toBeNull()
  })

  it('takes the detected stack, or says it was added by hand', () => {
    const repo = folder()
    mkdirSync(join(repo, 'app', 'lib'), { recursive: true })
    writeFileSync(join(repo, 'app', 'pubspec.yaml'), 'name: app')
    writeFileSync(join(repo, 'app', 'lib', 'main.dart'), '')
    mkdirSync(join(repo, 'docs'))
    expect(addedScope(repo, 'app/')).toMatchObject({ path: 'app/', kind: 'app', stacks: [{ stack: 'Flutter', evidence: 'pubspec.yaml' }] })
    expect(addedScope(repo, 'docs/')).toMatchObject({ path: 'docs/', stacks: [{ stack: '—', evidence: 'ajouté à la main', skill: '—' }] })
  })
})

describe('a folder picked in the Finder', () => {
  it('says whether it is a git repo, and becomes one once initialized', () => {
    const dir = folder()
    expect(pickedFolder(dir, false)).toMatchObject({ isRepo: false, declared: false })
    initRepo(dir)
    expect(pickedFolder(dir, false).isRepo).toBe(true)
  })

  it('is a project without a GitHub remote, under the slug it was declared with', () => {
    const dir = folder()
    initRepo(dir)
    expect(read(dir)).toBeNull()
    expect(read(dir, 'mon-projet')).toMatchObject({ slug: 'mon-projet', setup: null })
  })
})

describe('the folder tree of « Ce qu\'on a trouvé »', () => {
  it('lists the folders, sorted, without dependencies nor hidden folders', () => {
    const root = tree({
      'services/auth/package.json': {},
      'services/billing/package.json': {},
      'apps/web/node_modules/x/package.json': {},
      '.git/HEAD': 'ref',
    })
    const t = folderTree(root, 3)
    expect(t.map((n) => n.path)).toEqual(['apps/', 'services/'])
    expect(t[0].children.map((n) => n.path)).toEqual(['apps/web/'])
    expect(t[0].children[0].children).toEqual([])
    expect(t[1].children.map((n) => n.name)).toEqual(['auth', 'billing'])
  })
})
