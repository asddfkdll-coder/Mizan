import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import { conversationRouter } from "./routers/conversation-router";
import { messageRouter } from "./routers/message-router";
import { accountingRouter } from "./routers/accounting-router";
import { entityRouter } from "./routers/entity-router";
import { accountingEngineRouter } from "./routers/accounting-engine-router";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  conversation: conversationRouter,
  message: messageRouter,
  accounting: accountingRouter,
  accountingEngine: accountingEngineRouter,
  entity: entityRouter,
});

export type AppRouter = typeof appRouter;
