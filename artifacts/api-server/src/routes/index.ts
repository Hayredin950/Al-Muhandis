import { Router, type IRouter } from "express";
import { demoRouter } from "../demo";
import { databaseUsable } from "../lib/database-health";
import healthRouter from "./health";
import quranRouter from "./quran";
import hadithRouter from "./hadith";
import chainsRouter from "./chains";
import narratorsRouter from "./narrators";
import peopleRouter from "./people";
import searchRouter from "./search";
import bookmarksRouter from "./bookmarks";
import aiRouter from "./ai";
import collectionsRouter from "./collections";
import authRouter from "./auth";
import contentRouter from "./content";
import ragRouter from "./rag";
import automationRouter from "./automation";

const router: IRouter = Router();

// Serve the attributed offline snapshot whenever the database is absent,
// unreachable, or not migrated. A configured-but-empty database must never
// turn every content page into a 500. Routes the snapshot does not cover fall
// through to the normal routers (live proxies still work) or return a clear
// 503/404 instead of inventing data.
router.use((req, res, next) => {
  databaseUsable()
    .then((usable) => {
      if (usable) {
        next();
        return;
      }
      demoRouter(req, res, (error?: unknown) => {
        if (error) {
          next(error);
          return;
        }
        next();
      });
    })
    .catch(next);
});

router.use(healthRouter);
router.use(quranRouter);
router.use(hadithRouter);
router.use(chainsRouter);
router.use(narratorsRouter);
router.use(peopleRouter);
router.use(searchRouter);
router.use(bookmarksRouter);
router.use(aiRouter);
router.use(authRouter);
router.use(collectionsRouter);
router.use(contentRouter);
router.use(ragRouter);
router.use(automationRouter);

export default router;
