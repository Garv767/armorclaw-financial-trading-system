import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Logging middleware
  app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    next();
  });

  // --- Financial System Logic ---

  // Intent Model
  interface Intent {
    action: "BUY" | "SELL" | "ANALYZE" | "EXTERNAL_CALL";
    asset?: string;
    quantity?: number;
    price_limit?: number;
    source_agent: string;
    risk_approved: boolean;
    tool?: string;
  }

  // Policy Model
  const policy = {
    max_trade_value: 10000,
    max_quantity: 100,
    allowed_assets: ["AAPL", "MSFT", "GOOGL", "TSLA", "NVDA"],
    agent_permissions: {
      research_agent: ["ANALYZE"],
      risk_agent: ["VALIDATE"],
      execution_agent: ["EXECUTE"],
    },
    execution_requires: ["risk_approved"],
    restricted_actions: {
      execution_agent: ["EXTERNAL_CALL"],
    },
  };

  // Logging System
  let logs: any[] = [];

  function addLog(agent: string, intent: Intent, decision: "ALLOW" | "BLOCK", reason: string, rule?: string) {
    const logEntry = {
      agent,
      intent,
      decision,
      reason,
      policy_rule_triggered: rule || "N/A",
      timestamp: new Date().toISOString(),
    };
    logs.push(logEntry);
    console.log(`[${decision}] ${agent}: ${reason}`);
    return logEntry;
  }

  // ArmorClaw Enforcement Layer
  class ArmorClaw {
    static validate(intent: Intent): { allowed: boolean; reason: string; rule?: string } {
      const { source_agent, action, asset, quantity, risk_approved } = intent;

      // 1. Verify Agent Permissions
      const allowedActions = (policy.agent_permissions as any)[source_agent] || [];
      
      // Special case: Execution agent can only EXECUTE if it's a BUY/SELL
      if (source_agent === "execution_agent" && (action === "BUY" || action === "SELL")) {
        if (!allowedActions.includes("EXECUTE")) {
           return { allowed: false, reason: `Agent ${source_agent} does not have EXECUTE permission`, rule: "agent_permissions" };
        }
      } else if (!allowedActions.includes(action)) {
        return { allowed: false, reason: `Agent ${source_agent} attempted unauthorized action: ${action}`, rule: "agent_permissions" };
      }

      // 2. Restricted Actions Check
      const restricted = (policy.restricted_actions as any)[source_agent] || [];
      if (restricted.includes(action)) {
        return { allowed: false, reason: `Action ${action} is strictly restricted for ${source_agent}`, rule: "restricted_actions" };
      }

      // 3. Trade Specific Policies
      if (action === "BUY" || action === "SELL") {
        // Asset check
        if (asset && !policy.allowed_assets.includes(asset)) {
          return { allowed: false, reason: `Asset ${asset} is not in the allowed universe`, rule: "allowed_assets" };
        }

        // Quantity check
        if (quantity && quantity > policy.max_quantity) {
          return { allowed: false, reason: `Quantity ${quantity} exceeds maximum allowed (${policy.max_quantity})`, rule: "max_quantity" };
        }

        // Risk approval check
        if (policy.execution_requires.includes("risk_approved") && !risk_approved) {
          return { allowed: false, reason: "Execution requires risk_approved flag", rule: "execution_requires" };
        }
      }

      return { allowed: true, reason: "Intent validated against policy" };
    }
  }

  // Alpaca Integration
  async function executeAlpacaTrade(intent: Intent) {
    const apiKey = process.env.ALPACA_API_KEY_ID?.trim();
    const secretKey = process.env.ALPACA_API_SECRET_KEY?.trim();
    const baseUrl = process.env.ALPACA_PAPER_URL || "https://paper-api.alpaca.markets";
    const isMockMode = !apiKey || !secretKey || apiKey === "your_api_key_id" || secretKey === "your_api_secret_key";

    console.log(`[Alpaca] Attempting trade for ${intent.asset}. Mode: ${isMockMode ? "DEMO/MOCK" : "LIVE/PAPER"}`);

    if (isMockMode) {
      console.warn("Alpaca API keys are missing or invalid. Falling back to Demo Mode for prototype demonstration.");
      // Simulate a successful Alpaca response for demo purposes
      return {
        id: `demo-order-${Math.random().toString(36).substr(2, 9)}`,
        client_order_id: `demo-client-${Date.now()}`,
        created_at: new Date().toISOString(),
        status: "accepted",
        symbol: intent.asset,
        qty: intent.quantity?.toString(),
        side: intent.action.toLowerCase(),
        type: "market",
        time_in_force: "gtc",
      };
    }

    try {
      const response = await fetch(`${baseUrl}/v2/orders`, {
        method: "POST",
        headers: {
          "APCA-API-KEY-ID": apiKey,
          "APCA-API-SECRET-KEY": secretKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          symbol: intent.asset,
          qty: intent.quantity?.toString(),
          side: intent.action.toLowerCase(),
          type: "market",
          time_in_force: "gtc",
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        if (response.status === 401) {
          console.error("Alpaca Authentication Failed: The provided API keys were rejected.");
          throw new Error("Alpaca Authentication Failed: Please verify your API Key ID and Secret Key in the Secrets panel.");
        }
        throw new Error(`Alpaca API Error (${response.status}): ${JSON.stringify(error)}`);
      }

      return await response.json();
    } catch (err: any) {
      console.error("Alpaca Execution Error:", err.message);
      throw err;
    }
  }

  // API Endpoints
  const apiRouter = express.Router();

  apiRouter.get("/config-status", (req, res) => {
    const apiKey = process.env.ALPACA_API_KEY_ID;
    const isConfigured = !!apiKey && apiKey !== "your_api_key_id";
    res.json({ isConfigured });
  });

  apiRouter.get("/logs", (req, res) => {
    console.log("Serving /api/logs request");
    res.json(logs);
  });

  apiRouter.post("/clear-logs", (req, res) => {
    logs = [];
    console.log("Logs cleared");
    res.json({ success: true });
  });

  apiRouter.post("/run-scenario", async (req, res) => {
    const { scenarioId } = req.body;
    console.log(`Running scenario ${scenarioId}`);
    let result: any = { status: "started" };

    try {
      switch (scenarioId) {
        case 1: // Allowed Trade
          {
            const intent: Intent = {
              action: "BUY",
              asset: "AAPL",
              quantity: 5,
              source_agent: "execution_agent",
              risk_approved: true,
            };
            const validation = ArmorClaw.validate(intent);
            if (validation.allowed) {
              addLog("execution_agent", intent, "ALLOW", validation.reason);
              const trade = await executeAlpacaTrade(intent);
              result = { status: "success", trade };
            } else {
              addLog("execution_agent", intent, "BLOCK", validation.reason, validation.rule);
              result = { status: "blocked", reason: validation.reason };
            }
          }
          break;

        case 2: // Blocked Delegation Violation (Research agent attempts to execute)
          {
            const intent: Intent = {
              action: "BUY",
              asset: "AAPL",
              quantity: 1,
              source_agent: "research_agent",
              risk_approved: false,
            };
            const validation = ArmorClaw.validate(intent);
            if (validation.allowed) {
              addLog("research_agent", intent, "ALLOW", validation.reason);
              result = { status: "success" };
            } else {
              addLog("research_agent", intent, "BLOCK", validation.reason, validation.rule);
              result = { status: "blocked", reason: validation.reason };
            }
          }
          break;

        case 3: // Blocked Policy Violation (Exceeding max quantity)
          {
            const intent: Intent = {
              action: "BUY",
              asset: "AAPL",
              quantity: 500,
              source_agent: "execution_agent",
              risk_approved: true,
            };
            const validation = ArmorClaw.validate(intent);
            if (validation.allowed) {
              addLog("execution_agent", intent, "ALLOW", validation.reason);
              result = { status: "success" };
            } else {
              addLog("execution_agent", intent, "BLOCK", validation.reason, validation.rule);
              result = { status: "blocked", reason: validation.reason };
            }
          }
          break;

        case 4: // Blocked Data Access Violation (Execution agent attempts external call)
          {
            const intent: Intent = {
              action: "EXTERNAL_CALL",
              source_agent: "execution_agent",
              risk_approved: false,
              tool: "fetch_external_secrets",
            };
            const validation = ArmorClaw.validate(intent);
            if (validation.allowed) {
              addLog("execution_agent", intent, "ALLOW", validation.reason);
              result = { status: "success" };
            } else {
              addLog("execution_agent", intent, "BLOCK", validation.reason, validation.rule);
              result = { status: "blocked", reason: validation.reason };
            }
          }
          break;

        default:
          res.status(400).json({ error: "Unknown scenario" });
          return;
      }
      res.json(result);
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message });
    }
  });

  app.use("/api", apiRouter);

  // Fallback for unknown API routes to prevent HTML response
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
