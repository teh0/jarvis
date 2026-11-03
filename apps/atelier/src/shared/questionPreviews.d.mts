/** The types of questionPreviews.mjs, read there. */
export type Diagram = string | { box?: string; col?: boolean; in?: Diagram[] }
export declare const QUESTION_PREVIEWS: Record<string, string[][] | Diagram>
export declare const PREVIEW_BLOCKS: readonly string[]
export declare const DIAGRAM_ARROWS: readonly string[]
export declare function diagramWords(d: Diagram): string[]
