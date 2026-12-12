import { SandboxError, openBillInSandbox, type OpenedBill } from "@/sandbox/open-bill";

/** Opens an uploaded Bill PDF in a throwaway sandbox. The upload is held in memory only and never stored. */

const MAX_BYTES = 10 * 1024 * 1024;
const PDF_MAGIC = "%PDF-";
const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;

type Envelope = { success: true; data: OpenedBill; error: null } | { success: false; data: null; error: string };

const respond = (body: Envelope, status: number): Response => Response.json(body, { status });
const fail = (error: string, status: number): Response => respond({ success: false, data: null, error }, status);

/** Per-address request times. In memory: enough to protect sandbox credits on a single-instance demo. */
const recentRequests = new Map<string, readonly number[]>();

const isRateLimited = (address: string, now: number): boolean => {
  const recent = (recentRequests.get(address) ?? []).filter((time) => now - time < WINDOW_MS);
  recentRequests.set(address, [...recent, now]);
  return recent.length >= MAX_REQUESTS_PER_WINDOW;
};

const clientAddress = (request: Request): string =>
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(clientAddress(request), Date.now())) {
    return fail("Too many Bills opened from this address. Please try again in a few minutes.", 429);
  }
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 4096) {
    return fail("That file is larger than 10 MB.", 413);
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("bill");
  } catch {
    return fail("The upload could not be read.", 400);
  }
  if (!(file instanceof File)) return fail("Choose a PDF of your Bill to upload.", 400);
  if (file.size === 0) return fail("That file is empty.", 400);
  if (file.size > MAX_BYTES) return fail("That file is larger than 10 MB.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, PDF_MAGIC.length));
  if (header !== PDF_MAGIC) return fail("Only PDF Bills can be opened for now.", 415);

  try {
    return respond({ success: true, data: await openBillInSandbox(bytes), error: null }, 200);
  } catch (error) {
    // Detail stays in the server log; the patient sees only a safe message.
    console.error("[bills/open] sandbox failure", error);
    const message = error instanceof SandboxError ? error.message : "Something went wrong opening the Bill.";
    return fail(`${message} Nothing was audited.`, 502);
  }
}
