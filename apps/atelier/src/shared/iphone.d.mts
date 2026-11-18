/** The types of iphone.mjs, read there. */

export declare const WDA_SETTING: string
export declare const APP_STORE: string

/** An element on screen: its centre in points, what a tap takes. */
export type PhoneElement = {
  ref: number
  type: string
  label: string
  value: string
  x: number
  y: number
  rect: { x: number; y: number; width: number; height: number }
}

/** A node of WDA's source, as `/source?format=json` answers it. */
export type SourceNode = {
  type?: string
  label?: string | null
  name?: string | null
  value?: string | null
  isVisible?: string | boolean
  rect?: { x: number; y: number; width: number; height: number }
  children?: SourceNode[]
}

export declare function compactElements(tree: SourceNode | { value: SourceNode }, size?: { width: number; height: number }): PhoneElement[]
export declare function formatElements(list: PhoneElement[]): string
export declare function elementAt(list: PhoneElement[], x: number, y: number): PhoneElement | null
export declare function spendingWord(label: string, bundleId?: string): string
export declare function paymentSheetIn(texts: unknown[], bundleId?: string): boolean
export declare function paywallIn(texts: unknown[]): boolean
export declare function leaves(label: string): boolean
export declare function storeAppOf(link: string): { id: string; country: string } | null
export declare function lookedUp(json: unknown): { bundleId: string; name: string } | null

type Point = { x: number; y: number }
export type WdaClient = {
  ready(ms?: number): Promise<boolean>
  screen(): Promise<{ screenSize: { width: number; height: number }; scale: number }>
  screenshot(): Promise<Buffer>
  source(): Promise<SourceNode>
  activeApp(): Promise<{ bundleId?: string; name?: string }>
  alertText(): Promise<string>
  alertButtons(): Promise<string[]>
  alert(action: 'accept' | 'dismiss', name?: string): Promise<unknown>
  tap(x: number, y: number): Promise<unknown>
  swipe(from: Point, to: Point, ms?: number): Promise<unknown>
  type(text: string): Promise<unknown>
  home(): Promise<unknown>
  appState(bundleId: string): Promise<number>
  launch(bundleId: string): Promise<unknown>
  openUrl(url: string): Promise<unknown>
  settings(s: Record<string, unknown>): Promise<unknown>
}
export type WdaErrorKind = 'timeout' | 'unreachable' | 'unreadable' | 'wda'
export type WdaError = Error & { kind: WdaErrorKind; status?: number; code?: string }
export declare function wdaError(kind: WdaErrorKind, message: string, extra?: Record<string, unknown>): WdaError
export declare function pictureOf(value: unknown): Buffer
export declare function wdaClient(url: string, timeout?: number): WdaClient
