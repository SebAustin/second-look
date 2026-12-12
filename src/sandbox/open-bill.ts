import { readFile } from "node:fs/promises";
import path from "node:path";
import { Sandcovery } from "@sandcovery/sdk";
import { z } from "zod";

/**
 * Opens an untrusted Bill PDF inside a throwaway Sandcovery sandbox and returns its text.
 * The file is never parsed in this process.
 */

const ASSET_DIR = path.join(process.cwd(), "sandbox-assets");
const REMOTE_DIR = "/tmp/second-look";
const SANDBOX_SIZE = "sandcovery/1x2";
const SANDBOX_TTL_SECONDS = 180;
const EXTRACT_TIMEOUT_SECONDS = 60;

/**
 * provider-no-network: the provider blocks all outbound traffic for the whole sandbox.
 * process-no-network: the provider cannot, so the parser runs in its own empty network namespace.
 */
export type NetworkIsolation = "provider-no-network" | "process-no-network";

export type SandboxReceipt = Readonly<{
  provider: string;
  networkIsolation: NetworkIsolation;
  createdAt: string;
  destroyedAt: string;
}>;

export type OpenedBill = Readonly<{ text: string; pageCount: number; receipt: SandboxReceipt }>;

/** What the sandbox is doing right now, reported as it happens so the patient is not left watching a spinner. */
export type SandboxStage = "starting" | "copying" | "reading" | "destroying";

export class SandboxError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "SandboxError";
  }
}

const Extraction = z.object({ pageCount: z.number().int().nonnegative(), text: z.string() });

const ASSETS = [
  { local: "extract.py", remote: "extract.py" },
  { local: "pypdf-5.9.0-py3-none-any.whl", remote: "pypdf.whl" },
  { local: "typing_extensions-4.12.2-py3-none-any.whl", remote: "typing_extensions.whl" },
] as const;

const isUnsupported = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "unsupported";

type Client = InstanceType<typeof Sandcovery>;

/** Prefers a sandbox with no outbound network at all; falls back when no provider on this account can enforce that. */
const createSandbox = async (client: Client): Promise<{ id: string; provider: string; networkIsolation: NetworkIsolation }> => {
  const base = { slug: SANDBOX_SIZE, ttl_seconds: SANDBOX_TTL_SECONDS } as const;
  try {
    const sandbox = await client.sandboxes.create({ ...base, egress: { mode: "deny_all" } });
    return { id: sandbox.id, provider: String(sandbox.provider), networkIsolation: "provider-no-network" };
  } catch (error) {
    if (!isUnsupported(error)) throw error;
    const sandbox = await client.sandboxes.create(base);
    return { id: sandbox.id, provider: String(sandbox.provider), networkIsolation: "process-no-network" };
  }
};

/** `unshare -n` gives the parser a network namespace with no interfaces; it fails closed if unavailable. */
const extractCommand = (networkIsolation: NetworkIsolation): string =>
  networkIsolation === "process-no-network"
    ? `unshare -n python3 ${REMOTE_DIR}/extract.py`
    : `python3 ${REMOTE_DIR}/extract.py`;

const uploadInputs = async (client: Client, sandboxId: string, pdf: Uint8Array): Promise<void> => {
  const assets = await Promise.all(
    ASSETS.map(async ({ local, remote }) => ({ remote, bytes: new Uint8Array(await readFile(path.join(ASSET_DIR, local))) })),
  );
  await Promise.all([
    ...assets.map(({ remote, bytes }) => client.sandboxes.writeFile(sandboxId, `${REMOTE_DIR}/${remote}`, bytes)),
    client.sandboxes.writeFile(sandboxId, `${REMOTE_DIR}/bill.pdf`, pdf),
  ]);
};

export async function openBillInSandbox(pdf: Uint8Array, onStage: (stage: SandboxStage) => void = () => undefined): Promise<OpenedBill> {
  if (!process.env.SANDCOVERY_API_KEY) throw new SandboxError("The sandbox is not configured.");

  const client = new Sandcovery();
  let sandbox: Awaited<ReturnType<typeof createSandbox>>;
  onStage("starting");
  try {
    sandbox = await createSandbox(client);
  } catch (error) {
    throw new SandboxError("Could not start a sandbox to open the Bill.", { cause: error });
  }
  const createdAt = new Date().toISOString();

  try {
    onStage("copying");
    await uploadInputs(client, sandbox.id, pdf);
    onStage("reading");
    const result = await client.sandboxes.exec(sandbox.id, {
      command: extractCommand(sandbox.networkIsolation),
      timeout_seconds: EXTRACT_TIMEOUT_SECONDS,
    });
    if (result.exit_code !== 0) throw new SandboxError("The Bill could not be read as a PDF.");

    const extraction = Extraction.safeParse(JSON.parse(result.stdout.trim().split("\n").at(-1) ?? ""));
    if (!extraction.success) throw new SandboxError("The sandbox returned something unexpected.");

    // Destroy before answering, so the receipt reports a teardown that has already happened.
    onStage("destroying");
    await client.sandboxes.destroy(sandbox.id);
    return {
      ...extraction.data,
      receipt: {
        provider: sandbox.provider,
        networkIsolation: sandbox.networkIsolation,
        createdAt,
        destroyedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    // Best effort: the sandbox's own time limit destroys it even if this call fails.
    await client.sandboxes.destroy(sandbox.id).catch(() => undefined);
    if (error instanceof SandboxError) throw error;
    throw new SandboxError("Opening the Bill in the sandbox failed.", { cause: error });
  }
}
