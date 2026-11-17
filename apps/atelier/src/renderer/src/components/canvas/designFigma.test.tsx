// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'
import type { FigmaView } from '../../../../shared/designFigma'
import { FigmaFiles } from './designFigma'

afterEach(cleanup)

const file = (over: Partial<FigmaView['files'][number]>): FigmaView['files'][number] => ({
  name: 'Tidepool — UI',
  url: 'https://www.figma.com/design/Tp0FigmaUi8/Tidepool-UI',
  note: '',
  state: 'ok',
  thumb: null,
  missing: false,
  partition: null,
  ...over,
})

/** The cards of the Design page's index for the project's Figma files, each state as Figma's answer leaves it — no token, no Figma. */
describe('the Figma cards', () => {
  it('shows each file’s picture, name and note, and says what kept Figma from answering', () => {
    const view: FigmaView = {
      tokensChanged: false,
      files: [
        file({ note: 'Design validé par le client, il fait foi', thumb: 'atelier://figma-thumb/a.png' }),
        file({ name: 'Logo', url: 'https://www.figma.com/design/LoGo1/Logo', state: 'noToken' }),
        file({ name: 'Ancien', url: 'https://www.figma.com/design/OlD9/Ancien', missing: true }),
        file({ name: '', url: 'https://www.figma.com/design/F0rb/x', state: 'forbidden' }),
        file({ name: 'Réseau', url: 'https://www.figma.com/design/NeT/x', state: 'network' }),
      ],
    }
    const onOpen = vi.fn()
    const { getAllByRole, container } = render(<FigmaFiles view={view} onOpen={onOpen} />)
    const cards = getAllByRole('button')
    expect(cards).toHaveLength(5)
    expect(cards[0].textContent).toContain('Design validé par le client')
    expect(container.querySelector('img')?.getAttribute('src')).toBe('atelier://figma-thumb/a.png')
    expect(cards[1].textContent).toContain('Aucun compte Figma de Jarvis n’a de jeton')
    expect(cards[2].textContent).toContain('Fichier introuvable dans Figma')
    expect(cards[2].querySelector('.border-dashed')).not.toBeNull()
    expect(cards[3].textContent).toContain('Fichier Figma')
    expect(cards[3].textContent).toContain('Figma refuse le jeton')
    expect(cards[4].textContent).toContain('Figma ne répond pas')
    // A card in trouble still opens: Figma's editor, in its account's connection.
    fireEvent.click(cards[1])
    expect(onOpen).toHaveBeenCalledWith(view.files[1])
  })
})
