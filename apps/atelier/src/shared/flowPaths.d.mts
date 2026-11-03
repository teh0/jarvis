/** The types of flowPaths.mjs, read there. */
export declare function stepPaths(text: string, load: (skill: string) => string | null, seen?: string[]): string[]
export declare function leafSteps(text: string, load: (skill: string) => string | null): { path: string; next: string[]; gate: boolean }[]
export declare function checkStep(flow: string, step: string, load: (skill: string) => string | null, from?: string, asked?: boolean): string
export declare function checkDone(flow: string, at: string, load: (skill: string) => string | null): string
