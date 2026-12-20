// HallucyGenie -- Graceful shutdown tests
//
// The logger must not handle signals: the server owns the shutdown path so the
// database and the MCP child processes are closed before the process exits.

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";

const originalCwd = process.cwd();
const workdir = mkdtempSync(join(tmpdir(), "hg-shutdown-test-"));
process.chdir(workdir);
process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "debug";

const { createLogger } = await import("../../src/log.ts");
const { shutdown } = await import("../../src/server.ts");

after(() => {
    process.chdir(originalCwd);
    rmSync(workdir, { recursive: true, force: true });
});

describe("graceful shutdown", () => {
    it("flushes buffered logs while shutting down", async () => {
        createLogger({ service: "shutdown-test" }).error("shutdown marker");

        await shutdown();

        assert.match(
            readFileSync(join(workdir, "logs/dev.log"), "utf8"),
            /"msg":"shutdown marker"/
        );
    });

    it("keeps the logger free of signal handlers", () => {
        // Signal handlers live in the server entry point, not in the logger.
        const signalHandlers = process.listeners("SIGINT").length
            + process.listeners("SIGTERM").length;
        assert.equal(signalHandlers, 0);
    });
});
