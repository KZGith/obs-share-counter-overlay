(() => {
  "use strict";

  const fs = require("node:fs");
  const path = require("node:path");

  const root = __dirname;
  const tokenFile = path.join(root, "streamlabs-token.txt");
  const logFile = path.join(root, "streamlabs-events.log");
  const pidFile = path.join(root, "streamlabs-connector.pid");
  const localActionUrl = "http://127.0.0.1:8913/api/action?name=increment";
  const seen = new Set();
  let retryDelay = 2000;

  const processIsRunning = (pid) => {
    if (!Number.isInteger(pid) || pid <= 0) return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };

  const acquireProcessLock = () => {
    if (fs.existsSync(pidFile)) {
      const existingPid = Number.parseInt(fs.readFileSync(pidFile, "utf8").trim(), 10);
      if (existingPid !== process.pid && processIsRunning(existingPid)) {
        console.log("Streamlabs connector is already running.");
        return false;
      }
      fs.rmSync(pidFile, { force: true });
    }

    try {
      fs.writeFileSync(pidFile, String(process.pid), { encoding: "utf8", flag: "wx" });
    } catch (error) {
      if (error.code === "EEXIST") {
        console.log("Streamlabs connector is already starting.");
        return false;
      }
      throw error;
    }

    const releaseProcessLock = () => {
      try {
        if (fs.readFileSync(pidFile, "utf8").trim() === String(process.pid)) {
          fs.rmSync(pidFile, { force: true });
        }
      } catch {
        // The lock was already removed.
      }
    };

    process.once("exit", releaseProcessLock);
    process.once("SIGINT", () => process.exit(0));
    process.once("SIGTERM", () => process.exit(0));
    return true;
  };

  const log = (message) => {
    const line = `${new Date().toISOString()} ${message}`;
    console.log(line);
    fs.appendFileSync(logFile, `${line}\n`, "utf8");
  };

  const collectStrings = (value, output = [], depth = 0) => {
    if (depth > 4 || value == null) return output;
    if (typeof value === "string") output.push(value.toLowerCase());
    else if (Array.isArray(value)) value.forEach((item) => collectStrings(item, output, depth + 1));
    else if (typeof value === "object") {
      Object.entries(value).forEach(([key, item]) => {
        output.push(String(key).toLowerCase());
        collectStrings(item, output, depth + 1);
      });
    }
    return output;
  };

  const isFacebookShare = (event) => {
    const type = String(event?.type || event?.event_type || event?.eventType || "").toLowerCase();
    const platform = String(event?.for || event?.platform || event?.source || "").toLowerCase();
    const words = collectStrings(event).join(" ");
    return type === "share" || type === "facebook_share" ||
      (words.includes("share") && (platform.includes("facebook") || words.includes("facebook")));
  };

  const eventId = (event) => String(
    event?.id || event?.event_id || event?.message?.[0]?.id ||
    `${event?.type || "event"}:${event?.created_at || event?.timestamp || JSON.stringify(event).slice(0, 180)}`
  );

  const increment = async (event) => {
    const id = eventId(event);
    if (seen.has(id)) return;
    seen.add(id);
    if (seen.size > 200) seen.delete(seen.values().next().value);
    try {
      const response = await fetch(localActionUrl, { cache: "no-store" });
      if (!response.ok) throw new Error(`local counter returned ${response.status}`);
      const data = await response.json();
      log(`Facebook Share received — counter is now ${data.count}.`);
    } catch (error) {
      log(`Share received, but the local counter could not update: ${error.message}`);
    }
  };

  const connect = () => {
    if (!fs.existsSync(tokenFile)) {
      log("Streamlabs token is missing; automatic shares are disabled.");
      return;
    }
    const token = fs.readFileSync(tokenFile, "utf8").trim();
    if (!token) {
      log("Streamlabs token is empty; automatic shares are disabled.");
      return;
    }

    const url = `wss://sockets.streamlabs.com/socket.io/?token=${encodeURIComponent(token)}&EIO=4&transport=websocket`;
    const socket = new WebSocket(url);

    socket.addEventListener("open", () => {
      retryDelay = 2000;
      log("Connected to Streamlabs real-time events.");
    });

    socket.addEventListener("message", async ({ data }) => {
      const packet = String(data);
      if (packet === "2") {
        socket.send("3");
        return;
      }
      if (packet.startsWith("0")) {
        socket.send("40");
        return;
      }
      if (!packet.startsWith("42")) return;
      try {
        const [name, event] = JSON.parse(packet.slice(2));
        const eventType = String(event?.type || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
        const eventFor = String(event?.for || event?.platform || "unknown").replace(/[^a-z0-9_-]/gi, "").slice(0, 40);
        log(`Streamlabs event received — name=${String(name).slice(0, 30)}, type=${eventType}, for=${eventFor}.`);
        if (name === "event" && isFacebookShare(event)) await increment(event);
      } catch (error) {
        log(`Ignored an unreadable Streamlabs event: ${error.message}`);
      }
    });

    socket.addEventListener("close", ({ code, reason }) => {
      const detail = reason ? ` (${code}: ${reason})` : ` (${code})`;
      log(`Streamlabs connection closed${detail}; retrying in ${Math.round(retryDelay / 1000)}s.`);
      setTimeout(connect, retryDelay);
      retryDelay = Math.min(30000, retryDelay * 2);
    });

    socket.addEventListener("error", () => socket.close());
  };

  if (process.argv.includes("--self-test")) {
    increment({ type: "share", for: "facebook_account", event_id: `self-test-${Date.now()}` });
    return;
  }

  if (!acquireProcessLock()) return;
  connect();
})();
