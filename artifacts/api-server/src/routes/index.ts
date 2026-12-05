import { Router, type IRouter } from "express";
import { hasDatabase } from "@workspace/db";
import { demoRouter } from "../demo";
import healthRouter from "./health";
import quranRouter from "./quran";
import hadithRouter from "./hadith";
import searchRouter from "./search";
import bookmarksRouter from "./bookmarks";
import aiRouter from "./ai";
import collectionsRouter from "./collections";
import contentRouter from "./content";
import ragRouter from "./rag";
import automationRouter from "./automation";

const router: IRouter = Router();

// With no database, serve the attributed offline snapshot first. Routes it
// does not cover fall through to the normal routers (live proxies still work)
// or return a clear 503/404 instead of inventing data.
if (!hasDatabase) {
  router.use(demoRouter);
}

router.use(healthRouter);
router.use(quranRouter);
router.use(hadithRouter);
router.use(searchRouter);
router.use(bookmarksRouter);
router.use(aiRouter);
router.use(collectionsRouter);
router.use(contentRouter);
router.use(ragRouter);
router.use(automationRouter);

export default router;
