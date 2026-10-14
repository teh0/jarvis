import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { AskView, type AskQuestion } from './AskView'
import { t } from '../../shared/i18n'

/**
 * One question, alone, in a dialog that gives it the room: the question and its choices first,
 * the context under them (AskView). « Plus tard » closes without answering.
 */
export default function QuestionDialog({
  q,
  position,
  total,
  answer,
  onAnswer,
  onClose,
}: {
  q: AskQuestion
  position: number
  total: number
  answer: string
  onAnswer: (r: string) => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88vh] w-[min(820px,94vw)] max-w-none grid-cols-[minmax(0,1fr)] overflow-x-hidden overflow-y-auto p-5 sm:max-w-none">
        <DialogTitle className="sr-only">{q.question}</DialogTitle>
        <DialogDescription className="sr-only">{t('questionDialog.description')}</DialogDescription>
        <AskView
          q={q}
          position={position}
          total={total}
          initial={answer}
          onAnswer={(r) => {
            onAnswer(r)
            onClose()
          }}
          secondary={{ label: t('questionDialog.later'), shortcut: 'Esc', run: onClose }}
        />
      </DialogContent>
    </Dialog>
  )
}
