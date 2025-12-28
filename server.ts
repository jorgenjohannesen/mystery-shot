import { Hono } from "hono";
import { serveStatic } from "hono/bun";
import { cors } from "hono/cors";
import type { ServerWebSocket } from "bun";
import * as db from "./db";

const app = new Hono();

// Rate limiting
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const limit = rateLimitMap.get(ip);

  if (!limit || now > limit.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 });
    return true;
  }

  if (limit.count >= 10) {
    return false;
  }

  limit.count++;
  return true;
}

// WebSocket clients
const displays = new Set<ServerWebSocket>();

function broadcastToDisplays(message: any) {
  const data = JSON.stringify(message);
  displays.forEach((ws) => {
    ws.send(data);
  });
}

// Middleware
app.use("/*", cors());

// Static files
app.get("/", serveStatic({ path: "./public/index.html" }));
app.get("/display", serveStatic({ path: "./public/display.html" }));
app.get("/admin", serveStatic({ path: "./public/admin.html" }));
app.use("/public/*", serveStatic({ root: "./" }));

// API Routes
app.get("/api/initial", async (c) => {
  const options = db.getAllOptions();
  const queue = db.getQueuedShots();
  const vippsString = db.getSetting("vippsString") || "";
  const activeTheme = db.getSetting("activeTheme") || "christmas";

  return c.json({ options, queue, vippsString, activeTheme });
});

app.get("/api/theme", async (c) => {
  const activeTheme = db.getSetting("activeTheme") || "christmas";
  return c.json({ theme: activeTheme });
});

app.post("/api/send", async (c) => {
  const clientIp = c.req.header("x-forwarded-for") || c.req.header("x-real-ip") || "unknown";

  if (!checkRateLimit(clientIp)) {
    return c.json({ error: "Rate limit exceeded" }, 429);
  }

  try {
    const body = await c.req.json();
    const { senderOptionId, receiverOptionId, shotTypeId } = body;

    // Validation
    if (!senderOptionId || !receiverOptionId || !shotTypeId) {
      return c.json({ error: "Missing required fields" }, 400);
    }

    // Check if there's already an active shot
    const activeShot = db.getActiveShot();
    if (activeShot) {
      // Add to queue if there's already an active shot
      const shot = db.addShot(
        senderOptionId,
        receiverOptionId,
        shotTypeId
      );

      // Notify all displays
      broadcastToDisplays({
        type: "queue_update",
        queue: db.getQueuedShots(),
      });

      broadcastToDisplays({
        type: "new_shot_notification",
        shot: {
          id: shot.id,
          receiverOptionId: shot.receiverOptionId,
          shotTypeId: shot.shotTypeId,
        },
      });

      return c.json({ success: true, shot });
    } else {
      // No active shot, add and immediately activate
      const shot = db.addShot(
        senderOptionId,
        receiverOptionId,
        shotTypeId
      );

      // Immediately activate the shot
      const activeShot = db.nextShot();

      // Notify displays of the active shot
      broadcastToDisplays({
        type: "next_shot",
        shot: activeShot,
      });

      broadcastToDisplays({
        type: "queue_update",
        queue: db.getQueuedShots(),
      });

      // Play notification sound
      broadcastToDisplays({
        type: "new_shot_notification",
      });

      return c.json({ success: true, shot: activeShot });
    }
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/options", async (c) => {
  try {
    const body = await c.req.json();
    const { token, type, label } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (!type || !label || (type !== "person" && type !== "shotType")) {
      return c.json({ error: "Invalid input" }, 400);
    }

    const option = db.addOption(type, label);

    // Notify all displays of updated options
    broadcastToDisplays({
      type: "options_update",
      options: db.getAllOptions(),
    });

    return c.json({ success: true, option });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/settings", async (c) => {
  try {
    const body = await c.req.json();
    const { token, vippsString } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (vippsString !== undefined) {
      db.updateSetting("vippsString", vippsString);
    }

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/delete-option", async (c) => {
  try {
    const body = await c.req.json();
    const { token, id } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (!id) {
      return c.json({ error: "Invalid input" }, 400);
    }

    db.deleteOption(id);

    // Notify all displays of updated options
    broadcastToDisplays({
      type: "options_update",
      options: db.getAllOptions(),
    });

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/delete-shot", async (c) => {
  try {
    const body = await c.req.json();
    const { token, id } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (!id) {
      return c.json({ error: "Invalid input" }, 400);
    }

    db.deleteShot(id);

    // Notify displays of updated queue
    broadcastToDisplays({
      type: "queue_update",
      queue: db.getQueuedShots(),
    });

    return c.json({ success: true });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/next", async (c) => {
  try {
    const body = await c.req.json();
    const { token } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const shot = db.nextShot();

    if (!shot) {
      return c.json({ error: "No shots in queue" }, 404);
    }

    // Notify displays
    broadcastToDisplays({
      type: "next_shot",
      shot,
    });

    broadcastToDisplays({
      type: "queue_update",
      queue: db.getQueuedShots(),
    });

    return c.json({ success: true, shot });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/history", async (c) => {
  try {
    const body = await c.req.json();
    const { token } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const history = db.getAllShots();
    return c.json({ success: true, history });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

app.post("/api/admin/theme", async (c) => {
  try {
    const body = await c.req.json();
    const { token, theme } = body;

    const adminToken = db.getSetting("adminToken");
    if (token !== adminToken) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    if (theme !== "western" && theme !== "christmas") {
      return c.json({ error: "Invalid theme. Must be 'western' or 'christmas'" }, 400);
    }

    db.updateSetting("activeTheme", theme);

    // Broadcast theme change to all connected displays
    broadcastToDisplays({
      type: "theme_update",
      theme,
    });

    return c.json({ success: true, theme });
  } catch (error) {
    return c.json({ error: "Invalid request" }, 400);
  }
});

// WebSocket handling
const server = Bun.serve({
  port: process.env.PORT || 3000,
  fetch(req, server) {
    const url = new URL(req.url);

    // Upgrade WebSocket connections
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req);
      if (upgraded) return undefined;
    }

    // Otherwise, handle with Hono
    return app.fetch(req, { ip: server.requestIP(req)?.address });
  },
  websocket: {
    open(ws) {
      console.log("WebSocket connected");
    },
    message(ws, message) {
      try {
        const data = JSON.parse(message.toString());

        switch (data.type) {
          case "register_display":
            displays.add(ws);
            console.log(`Display registered. Total displays: ${displays.size}`);
            // Send current state
            ws.send(
              JSON.stringify({
                type: "queue_update",
                queue: db.getQueuedShots(),
              })
            );
            ws.send(
              JSON.stringify({
                type: "options_update",
                options: db.getAllOptions(),
              })
            );
            ws.send(
              JSON.stringify({
                type: "theme_update",
                theme: db.getSetting("activeTheme") || "christmas",
              })
            );
            const activeShot = db.getActiveShot();
            if (activeShot) {
              ws.send(
                JSON.stringify({
                  type: "next_shot",
                  shot: activeShot,
                })
              );
            }
            break;

          case "submit_guess":
            const { shotId, guessedOptionId } = data;
            try {
              const result = db.submitGuess(shotId, guessedOptionId);
              broadcastToDisplays({
                type: "guess_result",
                shot: result.shot,
                correct: result.correct,
              });

              // After 3 seconds, automatically move to next shot
              setTimeout(() => {
                const nextShot = db.nextShot();
                if (nextShot) {
                  broadcastToDisplays({
                    type: "next_shot",
                    shot: nextShot,
                  });
                }
                broadcastToDisplays({
                  type: "queue_update",
                  queue: db.getQueuedShots(),
                });
              }, 3000);
            } catch (error: any) {
              ws.send(
                JSON.stringify({
                  type: "error",
                  message: error.message,
                })
              );
            }
            break;

          case "admin_next":
            const adminToken = db.getSetting("adminToken");
            if (data.token !== adminToken) {
              ws.send(
                JSON.stringify({
                  type: "error",
                  message: "Unauthorized",
                })
              );
              return;
            }

            const shot = db.nextShot();
            if (shot) {
              broadcastToDisplays({
                type: "next_shot",
                shot,
              });
              broadcastToDisplays({
                type: "queue_update",
                queue: db.getQueuedShots(),
              });
            }
            break;
        }
      } catch (error) {
        console.error("WebSocket message error:", error);
      }
    },
    close(ws) {
      displays.delete(ws);
      console.log(`Display disconnected. Total displays: ${displays.size}`);
    },
  },
});

console.log(`🍺 Mystery Shot server running on http://localhost:${server.port}`);
console.log(`📊 Display: http://localhost:${server.port}/display`);
console.log(`🔧 Admin: http://localhost:${server.port}/admin`);
