import { Router, type IRouter } from "express";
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
