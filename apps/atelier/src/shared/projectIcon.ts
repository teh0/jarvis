/**
 * A project's icon as the screen gets it (main/projectIcon.ts): where it comes from, the file from the repo's root
 * ('' for the image chosen in Jarvis), and `mono` for a mark drawn in `currentColor`, which takes the screen's ink.
 */
export type ProjectIcon = {
  source: 'image' | 'path' | 'app' | 'design' | 'web'
  url: string
  path: string
  mono?: boolean
}

/** What the project's icon settings show. */
export type IconSettings = {
  /** the icon on screen, from the first source that holds */
  icon: ProjectIcon | null
  /** an image is chosen in Jarvis */
  image: boolean
  /** `icon:` of the repo's jarvis.yaml, '' without one */
  named: string
  /** why that path doesn't hold, '' when it does */
  namedError: string
  /** what Jarvis finds in the repo by itself */
  found: ProjectIcon | null
  /** the repo has a jarvis.yaml Jarvis may write `icon:` in */
  writable: boolean
}
