import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import { createServer } from "./server.js";

export * from "./server.js";
export * from "./tools/generate.js";
export * from "./tools/audit.js";

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isEntryPoint = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;

if (isEntryPoint) {
  main().catch((error) => {
    console.error("seo-geo-mcp server error:", error);
    process.exit(1);
  });
}
