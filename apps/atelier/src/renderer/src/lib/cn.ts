import { createCn } from 'cn/config'

/**
 * `cn`, qui connaît notre échelle typographique.
 *
 * Sans ça, « text-small », « text-body »… se lisaient comme des COULEURS : un
 * `cn('text-small text-muted-foreground')` jetait la taille, et un bouton qui
 * recevait `text-body` perdait la couleur de son texte. Tout le rendu importe
 * « cn » ; l'alias de Vite et de TypeScript le fait pointer ici.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [{ text: ['caption', 'small', 'body', 'heading', 'reading', 'title', 'display', 'row', 'salon'] }],
    },
  },
})
