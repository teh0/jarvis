/** The setting where the main process publishes its public key for the run (see sealed.mjs). */
export const SEAL_KEY_SETTING: string
/** A key pair for this run of Jarvis, PEM both: the private half stays in memory. */
export function sealKeys(): { publicKey: string; privateKey: string }
/** A value sealed for the holder of the private key. */
export function seal(publicKey: string, value: string): string
/** The value back, or null when it can't be opened with this key. */
export function unseal(privateKey: string, sealed: string): string | null
