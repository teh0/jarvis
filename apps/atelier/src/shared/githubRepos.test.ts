import { describe, expect, it } from 'vitest'
import { cloneDestination, cloneFailure, clonePercent, cloneStep, folderName, homeRoot, mergeRepoLists, originOf, parseRepoList, redact, slugOfRemote } from './githubRepos'

const HOME = '/Users/theo'

describe('the GitHub list', () => {
  it('reads gh repo list, its missing fields as blanks, and leaves out what it cannot read', () => {
    const json = JSON.stringify([
      { nameWithOwner: 'teh0/jarvis', name: 'jarvis', owner: { login: 'teh0' }, description: ' The app ', primaryLanguage: { name: 'TypeScript' }, pushedAt: '2026-11-18T10:00:00Z', isPrivate: true, isFork: false, isArchived: false },
      { nameWithOwner: 'Les-Ignobles/site', primaryLanguage: null, description: null, pushedAt: null },
      { name: 'broken' },
    ])
    expect(parseRepoList(json)).toEqual([
      { slug: 'teh0/jarvis', owner: 'teh0', name: 'jarvis', description: 'The app', language: 'TypeScript', pushedAt: '2026-11-18T10:00:00Z', private: true, fork: false, archived: false },
      { slug: 'Les-Ignobles/site', owner: 'Les-Ignobles', name: 'site', description: '', language: '', pushedAt: '', private: false, fork: false, archived: false },
    ])
    expect(parseRepoList('not json')).toEqual([])
    expect(parseRepoList('{}')).toEqual([])
  })

  it('merges the owners’ lists, each repo once, the last pushed first', () => {
    const a = parseRepoList(JSON.stringify([{ nameWithOwner: 'o/a', pushedAt: '2026-01-01' }, { nameWithOwner: 'o/b', pushedAt: '2026-03-01' }]))
    const b = parseRepoList(JSON.stringify([{ nameWithOwner: 'O/A', pushedAt: '2026-01-01' }, { nameWithOwner: 'p/c', pushedAt: '2026-02-01' }]))
    expect(mergeRepoLists([a, b]).map((r) => r.slug)).toEqual(['o/b', 'p/c', 'o/a'])
  })
})

describe('a local repo’s GitHub twin', () => {
  it('reads the slug of https, ssh and scp-like remotes, and nothing of another host', () => {
    expect(slugOfRemote('https://github.com/Les-Ignobles/Jarvis.git')).toBe('les-ignobles/jarvis')
    expect(slugOfRemote('https://x-access-token:abc@github.com/o/n')).toBe('o/n')
    expect(slugOfRemote('git@github.com:o/n.git')).toBe('o/n')
    expect(slugOfRemote('ssh://git@github.com/o/n.git')).toBe('o/n')
    expect(slugOfRemote('git@gitlab.com:o/n.git')).toBeNull()
  })

  it('finds the origin’s url in a git config', () => {
    const config = '[core]\n\tbare = false\n[remote "upstream"]\n\turl = git@github.com:a/b.git\n[remote "origin"]\n\turl = https://github.com/o/n.git\n\tfetch = +refs/heads/*\n'
    expect(originOf(config)).toBe('https://github.com/o/n.git')
    expect(originOf('[core]\n')).toBeNull()
  })
})

describe('where a clone goes', () => {
  it('goes under ~/Sites when Jarvis looks there, else its first root', () => {
    expect(homeRoot(['/Volumes/code', `${HOME}/Sites/`], HOME)).toBe(`${HOME}/Sites`)
    expect(homeRoot(['/Volumes/code'], HOME)).toBe('/Volumes/code')
    expect(homeRoot([], HOME)).toBe(`${HOME}/Sites`)
  })

  it('puts the person’s own repo in the root, an organisation’s in its folder, the one already there whatever its case', () => {
    const base = { roots: [`${HOME}/Sites`], home: HOME, login: 'teh0' }
    expect(cloneDestination({ ...base, owner: 'teh0', name: 'jarvis', existing: [] })).toBe(`${HOME}/Sites/jarvis`)
    expect(cloneDestination({ ...base, owner: 'Les-Ignobles', name: 'site', existing: ['les-ignobles'] })).toBe(`${HOME}/Sites/les-ignobles/site`)
    expect(cloneDestination({ ...base, owner: 'Les-Ignobles', name: 'site', existing: ['LesIgnobles'] })).toBe(`${HOME}/Sites/LesIgnobles/site`)
    expect(cloneDestination({ ...base, owner: 'Basta-Batch-Cooking', name: 'app', existing: [] })).toBe(`${HOME}/Sites/basta-batch-cooking/app`)
  })

  it('makes a folder of a name', () => {
    expect(folderName('  Mon projet / v2 ')).toBe('Mon-projet-v2')
    expect(folderName('..hidden')).toBe('hidden')
  })
})

describe('a clone running', () => {
  it('reads git’s progress lines and weighs them', () => {
    expect(cloneStep('remote: Counting objects:  40% (4/10)')).toEqual({ phase: 'counting', percent: 40 })
    expect(cloneStep('Receiving objects:  45% (45/100), 1.2 MiB | 3 MiB/s')).toEqual({ phase: 'receiving', percent: 45 })
    expect(cloneStep('Resolving deltas: 100% (10/10), done.')).toEqual({ phase: 'resolving', percent: 100 })
    expect(cloneStep('Cloning into \'x\'...')).toBeNull()
    expect(clonePercent({ phase: 'receiving', percent: 50 })).toBe(45)
    expect(clonePercent({ phase: 'checkout', percent: 100 })).toBe(100)
  })

  it('says why it failed', () => {
    expect(cloneFailure("fatal: destination path 'x' already exists and is not an empty directory.")).toBe('exists')
    expect(cloneFailure('fatal: unable to access \'https://github.com/o/n/\': Could not resolve host: github.com')).toBe('network')
    expect(cloneFailure('fatal: Authentication failed for \'https://github.com/o/n/\'')).toBe('auth')
    expect(cloneFailure('GraphQL: Could not resolve to a Repository with the name \'o/n\'.')).toBe('notFound')
    expect(cloneFailure('something else')).toBe('other')
  })

  it('never lets a token through', () => {
    expect(redact('remote: https://bob:ghp_abcdefghijklmnop1234@github.com/o/n')).not.toMatch(/ghp_|abcdefghij/)
    expect(redact('token gho_ABCDEFGHIJKLMNOPQRST in the way')).toBe('token ••• in the way')
  })
})
