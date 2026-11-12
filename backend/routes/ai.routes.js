import { Router } from "express";
import aiController from "../controllers/ai.controller.js";

const router = Router();

router.get("/get-response", aiController.getResult);

export default router;
