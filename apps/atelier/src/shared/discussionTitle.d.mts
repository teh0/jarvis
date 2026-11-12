/** The types of discussionTitle.mjs, read there. */

export declare const MAX_DISCUSSION_TITLE: number

export declare function discussionTitle(lines: readonly string[]): string
export declare function titleKey(title: string | null | undefined): string
export declare function checkDiscussionTitle(
  raw: unknown,
  others: readonly string[],
): { title: string; error?: undefined } | { error: 'empty' | 'long' | 'taken'; message: string; twin?: string; title?: undefined }
