import { Router } from "express";
import BookingController from "../controllers/booking.controller.js";

const router = Router();

router.post("/", BookingController.create);
router.get("/", BookingController.getAll);
router.get("/:id", BookingController.getOne);
router.put("/:id", BookingController.update);
router.delete("/:id", BookingController.delete);

export default router;
