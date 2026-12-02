/**
 * Nickname + 4-digit PIN: no sign-up, but your progress can follow you to another phone.
 * Server side: supabase/migrations/20261202000000_nickname_pin.sql.
 */
import { getJSON, setJSON } from './storage';
import { supabase } from './supabase';

export type NicknameStatus = 'free' | 'taken' | 'mine' | 'unknown';
export type AccountError = 'not_found' | 'wrong_pin' | 'locked' | 'banned' | 'nickname_taken' | 'bad_pin' | 'bad_nickname' | 'offline' | 'failed';

/** whether nickname + PIN features are available (they need the server) */
export const accountsEnabled = !!supabase;

/** Is the nickname claimed (PIN-protected) by someone else? Works before signing in. */
export async function nicknameStatus(nickname: string): Promise<NicknameStatus> {
  if (!supabase || !nickname.trim()) return 'unknown';
  const { data, error } = await supabase.rpc('nickname_status', { p_nickname: nickname });
  return error ? 'unknown' : (data as NicknameStatus);
}

const errorOf = (e: { message?: string } | null | undefined): AccountError => {
  const m = e?.message ?? '';
  const known: AccountError[] = ['nickname_taken', 'bad_pin', 'bad_nickname', 'not_found', 'wrong_pin', 'locked', 'banned'];
  return known.find((k) => m.includes(k)) ?? 'failed';
};

/** Set or change the PIN of the signed-in account (claims its nickname). */
export async function setPinOnServer(pin: string): Promise<AccountError | null> {
  if (!supabase) return 'offline';
  const { error } = await supabase.rpc('set_pin', { p_pin: pin });
  return error ? errorOf(error) : null;
}

/** Rename the signed-in account (kept unique when it has a PIN). */
export async function changeNicknameOnServer(nickname: string): Promise<AccountError | null> {
  if (!supabase) return null;
  const { error } = await supabase.rpc('change_nickname', { p_nickname: nickname });
  return error ? errorOf(error) : null;
}

export interface RestoredProfile {
  nickname: string;
  country: string | null;
  party: string | null;
  avatar: string | null;
}

/** Move a PIN-protected account to this install (needs a signed-in, usually brand-new anonymous session). */
export async function restoreOnServer(nickname: string, pin: string): Promise<RestoredProfile | AccountError> {
  if (!supabase) return 'offline';
  const { data, error } = await supabase.rpc('restore_account', { p_nickname: nickname, p_pin: pin });
  if (error) return errorOf(error);
  const r = data as RestoredProfile & { error?: AccountError };
  return r.error ?? r;
}

const DEVICE = 'kv.device';
/** a random id for this install (kept when signing out) – groups accounts made on the same phone */
export async function deviceId(): Promise<string> {
  const have = await getJSON<string>(DEVICE);
  if (have) return have;
  const id = 'd-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  await setJSON(DEVICE, id);
  return id;
}

/** the nickname used last on this phone (shown when starting again after signing out) */
export const LAST_NICK = 'kv.lastNickname';
export interface LastNickname {
  nickname: string;
  hasPin: boolean;
}

/** messages for the errors, in Korean and English (other languages via the dictionaries) */
export function accountErrorText(e: AccountError, ko: boolean): string {
  const m: Record<AccountError, [string, string]> = {
    not_found: ['이 닉네임으로 PIN이 설정된 기록이 없어요.', 'No PIN-protected progress was found for this nickname.'],
    wrong_pin: ['PIN이 맞지 않아요. 다시 확인해 주세요.', 'That PIN is not right. Please check it.'],
    locked: ['PIN을 여러 번 틀려서 15분 동안 잠겼어요. 잠시 후 다시 시도하세요.', 'Too many wrong PINs – locked for 15 minutes. Please try again later.'],
    banned: ['이 계정은 사용할 수 없어요.', 'This account cannot be used.'],
    nickname_taken: ['이 닉네임은 다른 사람이 PIN으로 사용 중이에요. 닉네임을 바꿔 주세요.', 'Someone else already uses this nickname with a PIN. Please choose another nickname.'],
    bad_pin: ['PIN은 숫자 4자리예요.', 'The PIN must be 4 digits.'],
    bad_nickname: ['닉네임을 1~20자로 입력해 주세요.', 'Please enter a nickname of 1–20 characters.'],
    offline: ['서버에 연결되어 있지 않아요.', 'Not connected to the server.'],
    failed: ['잠시 후 다시 시도해 주세요.', 'Something went wrong – please try again.'],
  };
  return m[e][ko ? 0 : 1];
}
