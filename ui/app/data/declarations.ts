// ui/app/data/declarations.ts
//
// Controls Pulse cannot read and an administrator declares (request: "o IP allowlist deve ser critério crítico assim
// como tokens … precisamos proteger os clientes"). The IP allowlist lives in Account Management, readable only with an
// account credential; Pulse never holds one ("o app não pode ter nada que coloque em risco"), so the administrator
// states it here and the criterion reads the statement. Until it is declared the criterion is not met.
//
// Stored in the app state (one value per environment, shared by everyone who opens the app), like the estate target,
// so the score saved in the history is the same whoever ran it. Holds a yes and a date: no person, no address range.

import { stateClient } from "@dynatrace-sdk/client-state";

export interface Declaration {
  /** The control is in place, as the administrator declared it. */
  enabled: boolean;
  /** When it was declared (ISO 8601). */
  at: string;
}

export interface Declarations {
  ipAllowlist?: Declaration;
}

export type DeclarationKey = keyof Declarations;

const KEY = "pulse.declarations";

/** The criteria a declaration answers, by declaration. */
export const DECLARED_CRITERIA: Readonly<Record<DeclarationKey, string>> = { ipAllowlist: "g23" };
export const DECLARED_IDS: ReadonlySet<string> = new Set(Object.values(DECLARED_CRITERIA));

const clean = (raw: unknown): Declaration | undefined => {
  const d = raw as Partial<Declaration> | null | undefined;
  return d && typeof d.enabled === "boolean" && typeof d.at === "string" && !Number.isNaN(Date.parse(d.at))
    ? { enabled: d.enabled, at: d.at }
    : undefined;
};

const isNotFound = (e: unknown) => {
  const status = (e as { response?: { status?: number }; status?: number } | null)?.response?.status ?? (e as { status?: number } | null)?.status;
  return status === 404 || /not.?found|unknown key/i.test(String((e as Error | null)?.message ?? ""));
};

/** The stored declarations. Nothing stored is an empty set; a state that cannot be read throws. */
async function read(): Promise<Declarations> {
  try {
    const state = await stateClient.getAppState({ key: KEY });
    const raw = JSON.parse(state.value) as Record<string, unknown>;
    return { ipAllowlist: clean(raw.ipAllowlist) };
  } catch (e) {
    if (isNotFound(e)) return {};
    throw e;
  }
}

/** The stored declarations, or none when the state cannot be read (for the dialog). */
export async function loadDeclarations(): Promise<Declarations> {
  try { return await read(); } catch { return {}; }
}

/** Declares a control in place or not, dated now. */
export async function saveDeclaration(key: DeclarationKey, enabled: boolean): Promise<Declarations> {
  const current = await read();
  const next: Declarations = { ...current, [key]: { enabled, at: new Date().toISOString() } };
  await stateClient.setAppState({ key: KEY, body: { value: JSON.stringify(next) } });
  return next;
}

/** The reading of "declared:<key>": 1 when declared in place, 0 when not declared or declared off, -1 when the state
 *  cannot be read (an error, never a silent "not declared"). */
export async function readDeclared(key: string): Promise<number> {
  if (!(key in DECLARED_CRITERIA)) return -1;
  try {
    const d = (await read())[key as DeclarationKey];
    return d?.enabled ? 1 : 0;
  } catch {
    return -1;
  }
}

/** Opens the declarations dialog from anywhere in Pulse (the dialog lives with the header actions, on every page). */
export const OPEN_DECLARATIONS_EVENT = "pulse:open-declarations";
export const openDeclarations = () => window.dispatchEvent(new Event(OPEN_DECLARATIONS_EVENT));
