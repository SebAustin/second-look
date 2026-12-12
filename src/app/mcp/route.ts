import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { isRateLimited } from "@/lib/rate-limit";
import { createSecondLookServer } from "@/mcp/server";

/**
 * MCP endpoint (Streamable HTTP, stateless). Each request gets its own server and transport,
 * so nothing about a caller is kept between requests.
 */

const MAX_MCP_REQUESTS_PER_WINDOW = 120;

async function handle(request: Request): Promise<Response> {
  if (isRateLimited(request, "mcp", MAX_MCP_REQUESTS_PER_WINDOW)) {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32000, message: "Too many requests. Try again in a few minutes." }, id: null },
      { status: 429 },
    );
  }

  const server = createSecondLookServer();
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } catch (error) {
    console.error("[mcp] request failed", error);
    return Response.json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
