/** The types of shipmentLinks.mjs, read there. */

/** What a link opens: a pull request, a CI run, a deployment, a build, a release page, a dashboard. */
export type ShipmentLinkKind = 'pr' | 'ci' | 'deploy' | 'build' | 'release' | 'monitor'

/** One link of a shipment, as the release agent declared it; `other` only for an old untyped `link`. */
export type ShipmentLink = { kind: ShipmentLinkKind | 'other'; label: string; url: string }

export declare const SHIPMENT_LINK_KINDS: readonly ShipmentLinkKind[]
export declare const MAX_SHIPMENT_LINKS: number
export declare const MAX_LINK_LABEL: number

export declare function checkShipmentLinks(input: unknown, kept?: readonly ShipmentLink[]): { links: ShipmentLink[]; error?: undefined } | { error: string; links?: undefined }

export declare function shipmentLinksOf(row: { links?: string | null; link?: string | null } | null | undefined): ShipmentLink[]
