import { z } from 'zod';
import { baselineInputs } from './inputs';
import { ScenarioInputsSchema, type ScenarioInputs } from './schema';

export const STORAGE_KEY = 'auctis.demo.preferences.v1';
export const PreferencesSchema = z
  .object({ version: z.literal(1), inputs: ScenarioInputsSchema })
  .strict();

export function decodePreferences(raw: string | null): {
  inputs: ScenarioInputs;
  recovered: boolean;
} {
  if (raw === null) return { inputs: { ...baselineInputs }, recovered: false };
  try {
    if (raw.length > 2048) return { inputs: { ...baselineInputs }, recovered: true };
    const result = PreferencesSchema.safeParse(JSON.parse(raw));
    if (result.success) return { inputs: result.data.inputs, recovered: false };
  } catch {
    /* Corrupt local preferences are discarded rather than promoted into scenario facts. */
  }
  return { inputs: { ...baselineInputs }, recovered: true };
}

/** The only persisted content is two enumerated synthetic choices and their schema version. */
export function encodePreferences(inputs: ScenarioInputs): string {
  return JSON.stringify(PreferencesSchema.parse({ version: 1, inputs }));
}

export function readPreferences(storage: Pick<Storage, 'getItem'>): {
  inputs: ScenarioInputs;
  recovered: boolean;
} {
  try {
    return decodePreferences(storage.getItem(STORAGE_KEY));
  } catch {
    return { inputs: { ...baselineInputs }, recovered: true };
  }
}

export function writePreferences(
  storage: Pick<Storage, 'setItem'>,
  inputs: ScenarioInputs,
): boolean {
  try {
    storage.setItem(STORAGE_KEY, encodePreferences(inputs));
    return true;
  } catch {
    return false;
  }
}
