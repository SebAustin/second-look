import { fail } from "@/lib/api-envelope";
import { isRateLimited } from "@/lib/rate-limit";
import type { Envelope } from "@/lib/api-envelope";
import { SandboxError, openBillInSandbox, type OpenedBill, type SandboxStage } from "@/sandbox/open-bill";

/** Opens an uploaded Bill PDF in a throwaway sandbox. The upload is held in memory only and never stored. */

const MAX_BYTES = 10 * 1024 * 1024;
const PDF_MAGIC = "%PDF-";

const MAX_OPENS_PER_WINDOW = 5;

/** One line of the streamed response. */
export type OpenEvent = { stage: SandboxStage } | { result: Envelope<OpenedBill> };

export async function POST(request: Request): Promise<Response> {
  if (isRateLimited(request, "open", MAX_OPENS_PER_WINDOW)) {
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

  // The sandbox takes most of a minute, so progress is streamed as one JSON object per line:
  // {"stage": ...} as each step begins, then a final {"result": <envelope>}.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (message: OpenEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(message)}\n`));
      try {
        const opened = await openBillInSandbox(bytes, (stage) => send({ stage }));
        send({ result: { success: true, data: opened, error: null } });
      } catch (error) {
        // Detail stays in the server log; the patient sees only a safe message.
        console.error("[bills/open] sandbox failure", error);
        const message = error instanceof SandboxError ? error.message : "Something went wrong opening the Bill.";
        send({ result: { success: false, data: null, error: `${message} Nothing was audited.` } });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" },
  });
}
