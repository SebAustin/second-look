import { readFileSync } from "node:fs";
import path from "node:path";
import { ILLUSTRATIVE_REFERENCE_DATA } from "@/samples/sample-bills";
import { Snapshot, loadReferenceData, type LoadedReferenceData } from "./snapshot";

/** Server only. Reads the Reference Data snapshot once; without one, the app runs on illustrative values. */

const SNAPSHOT_PATH = path.join(process.cwd(), "data", "reference-data.json");
const PAIRS_PATH = path.join(process.cwd(), "data", "coding-pairs.txt");

function readSnapshot(): Snapshot | undefined {
  let text: string;
  try {
    text = readFileSync(SNAPSHOT_PATH, "utf8");
  } catch {
    return undefined;
  }
  const parsed = Snapshot.safeParse(JSON.parse(text));
  if (!parsed.success) {
    // A snapshot that exists but is malformed must not be silently replaced by demo values.
    throw new Error(`The Reference Data snapshot at ${SNAPSHOT_PATH} is not in the expected shape. Rebuild it with "pnpm reference-data".`);
  }
  return parsed.data;
}

function readPairs(): string | undefined {
  try {
    return readFileSync(PAIRS_PATH, "latin1");
  } catch {
    return undefined;
  }
}

let loaded: LoadedReferenceData | undefined;

export function getReferenceData(): LoadedReferenceData {
  loaded ??= loadReferenceData(readSnapshot(), readPairs(), ILLUSTRATIVE_REFERENCE_DATA);
  return loaded;
}
