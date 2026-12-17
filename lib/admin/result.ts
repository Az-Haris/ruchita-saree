import type { FieldErrors } from "../validation";

export type ActionFailure = { ok: false; error: string; fields?: FieldErrors; expired?: boolean };
export type ActionResult<T = object> = ({ ok: true } & T) | ActionFailure;

export const expired: ActionFailure = { ok: false, expired: true, error: "Your session has ended. Sign in again." };
