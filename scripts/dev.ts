const processes = [
  Bun.spawn([process.execPath, "x", "vite"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
  Bun.spawn([process.execPath, "--watch", "server/index.ts"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
];

function shutdown(exitCode = 0): never {
  for (const child of processes) {
    child.kill();
  }
  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());

const exitCode = await Promise.race(processes.map((child) => child.exited));
shutdown(exitCode);

export {};
