import { createCn } from 'cn/config'

/**
 * `cn`, qui connaît notre échelle typographique.
 *
 * Sans ça, « text-note », « text-ui »… se lisaient comme des COULEURS : un
 * `cn('text-note text-muted-foreground')` jetait la taille, et un bouton qui
 * recevait `text-ui` perdait la couleur de son texte. Tout le rendu importe
 * « cn » ; l'alias de Vite et de TypeScript le fait pointer ici.
 */
export const cn = createCn({
  extend: {
    classGroups: {
      'font-size': [{ text: ['micro', 'note', 'ui', 'page', 'lecture', 'titre', 'affiche'] }],
    },
  },
})
