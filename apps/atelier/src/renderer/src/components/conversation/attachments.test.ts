import { describe, expect, it } from 'vitest'
import { attachedFiles, fileParts, withFiles } from './attachments'

describe('the files joined to a message', () => {
  it('reads back what was sent: the words, then the files', () => {
    const sent = withFiles('Voici un ticket de bug', ['/Users/me/Downloads/bug.pdf', '/Users/me/notes.md'])
    expect(sent).toContain('Attached files, read them:')
    expect(attachedFiles(sent)).toEqual({ text: 'Voici un ticket de bug', files: ['/Users/me/Downloads/bug.pdf', '/Users/me/notes.md'] })
  })

  it('reads the messages sent before, under their French heading', () => {
    expect(attachedFiles('Voici\n\nFichiers joints, lis-les :\n- /a/b.pdf')).toEqual({ text: 'Voici', files: ['/a/b.pdf'] })
  })

  it("leaves a message alone when the heading is not followed by its list alone", () => {
    const own = 'Attached files, read them:\n- /a.pdf\nand then my own words'
    expect(attachedFiles(own)).toEqual({ text: own, files: [] })
    expect(attachedFiles('Juste des mots')).toEqual({ text: 'Juste des mots', files: [] })
    expect(withFiles('Juste des mots', [])).toBe('Juste des mots')
  })

  it('names a file by its name, its kind and its folder', () => {
    expect(fileParts('/Users/me/Downloads/bug_report.pdf')).toEqual({ name: 'bug_report.pdf', kind: 'PDF', folder: 'Downloads' })
    expect(fileParts('/tmp/Makefile')).toEqual({ name: 'Makefile', kind: '', folder: 'tmp' })
    expect(fileParts('/d/fdad933d-3900-49f2-a201-a66e0a781caa_Quantites.pdf').name).toBe('Quantites.pdf')
  })
})
