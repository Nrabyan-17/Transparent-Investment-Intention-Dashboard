import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = path.resolve(frontendRoot, "..");
const pythonExecutable =
  process.env.PYTHON_EXECUTABLE ??
  path.join(
    projectRoot,
    "venv",
    process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
  );
const nextCli = path.join(frontendRoot, "node_modules", "next", "dist", "bin", "next");
const apiUrl = "http://localhost:8001";
const healthUrl = `${apiUrl}/api/v1/health`;
const startupTimeout = 90_000;

if (!existsSync(pythonExecutable)) {
  console.error(
    `Python virtual environment not found: ${pythonExecutable}. Set PYTHON_EXECUTABLE or create the project venv.`,
  );
  process.exit(1);
}

if (!existsSync(nextCli)) {
  console.error("Next.js is not installed. Run npm install inside frontend first.");
  process.exit(1);
}

let backend;
let frontend;
let ownsBackend = false;
let shuttingDown = false;

function stop(child) {
  if (child && child.exitCode === null && child.signalCode === null) {
    child.kill();
  }
}

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  stop(frontend);
  if (ownsBackend) stop(backend);
  process.exitCode = exitCode;
}

function watch(child, name) {
  child.on("error", (error) => {
    console.error(`[${name}] ${error.message}`);
    shutdown(1);
  });
  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    console.error(`[${name}] exited (${signal ?? code ?? "unknown"})`);
    shutdown(code ?? 1);
  });
}

async function isBackendReady() {
  try {
    const response = await fetch(healthUrl, {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function waitForBackend() {
  const deadline = Date.now() + startupTimeout;
  let lastStatus = "not responding";

  while (Date.now() < deadline) {
    if (backend.exitCode !== null) {
      throw new Error("FastAPI stopped before becoming ready; check its terminal output.");
    }

    try {
      const response = await fetch(healthUrl, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) return;
      lastStatus = `HTTP ${response.status}`;
    } catch {
      lastStatus = "not responding";
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  throw new Error(
    `FastAPI did not become ready within ${startupTimeout / 1000} seconds (${lastStatus}).`,
  );
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

try {
  if (await isBackendReady()) {
    console.log(`[api] Reusing FastAPI at ${apiUrl}`);
  } else {
    console.log("[api] Starting FastAPI and waiting for the model...");
    backend = spawn(
      pythonExecutable,
      ["-m", "uvicorn", "backend.main:app", "--reload", "--port", "8001"],
      { cwd: projectRoot, stdio: "inherit", windowsHide: true },
    );
    ownsBackend = true;
    watch(backend, "api");
    await waitForBackend();
  }

  if (!shuttingDown) {
    console.log("[web] Starting Next.js at http://localhost:3000");
    frontend = spawn(
      process.execPath,
      [nextCli, "dev", "--hostname", "localhost", "--port", "3000"],
      {
        cwd: frontendRoot,
        stdio: "inherit",
        windowsHide: true,
      },
    );
    watch(frontend, "web");
  }
} catch (error) {
  console.error(
    `[stack] ${error instanceof Error ? error.message : "Unable to start the development stack."}`,
  );
  shutdown(1);
}
