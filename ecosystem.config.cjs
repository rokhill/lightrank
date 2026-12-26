module.exports = { apps: [{ name: "lightrank", script: "node_modules/next/dist/bin/next", args: "start -p 3100", cwd: __dirname, time: true, max_memory_restart: "700M" }] };
