/** The types of questionForms.mjs, read there. */
export type AnswerForm = 'one' | 'many' | 'text' | 'link' | 'file'
export type Look = 'text' | 'logo' | 'preview' | 'visual'
export declare const ANSWERS: readonly AnswerForm[]
export declare const LOOKS: readonly Look[]
export declare const PREVIEWS: readonly string[]
type Asked = { answer?: string; multiSelect?: boolean; input?: { kind?: string; placeholder?: string }; placeholder?: string; options?: { stacks?: string[]; preview?: string; visuals?: unknown }[] }
export declare function answerOf(q: Asked): AnswerForm
export declare function lookOf(q: Asked): Look
export declare function placeholderOf(q: Asked): string
export declare function missingShown(questions: unknown, folder: string, exists: (path: string) => boolean): string[]
