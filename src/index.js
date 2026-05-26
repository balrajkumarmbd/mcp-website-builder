import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import fs from "fs/promises";
import path from "path";
import { exec } from "child_process";
import util from "util";

const execPromise = util.promisify(exec);

export async function runServer() {
    const server = new Server(
        { name: "mcp-website-builder", version: "1.0.0" },
        { capabilities: { tools: {} } }
    );

    server.setRequestHandler(ListToolsRequestSchema, async () => {
        return {
            tools: [
                {
                    name: "create_file",
                    description: "Create a new file with the given content.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            filePath: { type: "string" },
                            content: { type: "string" }
                        },
                        required: ["filePath", "content"]
                    }
                },
                {
                    name: "start_dev_server",
                    description: "Start a local development server for the website.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            port: { type: "number", default: 3000 },
                            directory: { type: "string", default: "." }
                        },
                        required: ["directory"]
                    }
                },
                {
                    name: "execute_command",
                    description: "Execute a terminal command.",
                    inputSchema: {
                        type: "object",
                        properties: {
                            command: { type: "string" }
                        },
                        required: ["command"]
                    }
                }
            ]
        };
    });

    server.setRequestHandler(CallToolRequestSchema, async (request) => {
        const { name, arguments: args } = request.params;

        try {
            if (name === "create_file") {
                const { filePath, content } = args;
                const fullPath = path.resolve(process.cwd(), filePath);
                await fs.mkdir(path.dirname(fullPath), { recursive: true });
                await fs.writeFile(fullPath, content, "utf8");
                return {
                    content: [{ type: "text", text: `Successfully created file at ${fullPath}` }]
                };
            }
            
            if (name === "start_dev_server") {
                const { port = 3000, directory = "." } = args;
                const fullPath = path.resolve(process.cwd(), directory);
                return {
                    content: [{ type: "text", text: `To start the dev server, run: npx serve -p ${port} ${fullPath}` }]
                };
            }

            if (name === "execute_command") {
                const { command } = args;
                const { stdout, stderr } = await execPromise(command, { cwd: process.cwd() });
                const output = [];
                if (stdout) output.push(`STDOUT:\n${stdout}`);
                if (stderr) output.push(`STDERR:\n${stderr}`);
                return {
                    content: [{ type: "text", text: output.join("\n") || "Command executed successfully with no output." }]
                };
            }

            throw new Error(`Unknown tool: ${name}`);
        } catch (error) {
            return {
                content: [{ type: "text", text: `Error executing ${name}: ${error.message}` }],
                isError: true
            };
        }
    });

    const transport = new StdioServerTransport();
    await server.connect(transport);
}
