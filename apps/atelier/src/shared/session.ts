/**
 * Ce qu'une session dit d'elle-même, traduit depuis son flux JSON. C'est le
 * contrat entre le processus principal — qui lit le flux — et l'interface, qui
 * le rend. Il vit ici parce que les deux côtés le lisent.
 */
export type Block =
  | { type: 'text'; text: string }
  | { type: 'image'; media: string; data: string }

export type Event =
  | { kind: 'start'; session: string; model: string; source: string }
  | { kind: 'text'; text: string }
  | { kind: 'thinking'; text: string }
  | { kind: 'tool'; name: string; input: unknown; id: string }
  | { kind: 'result'; id: string; onData: string; error: boolean }
  | { kind: 'question'; id: string; input: unknown }
  | { kind: 'turn'; cost: number | null; error: boolean }
  | { kind: 'onExit'; code: number | null }
  | { kind: 'failure'; reason: string }
