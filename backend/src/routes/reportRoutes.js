import { Router } from "express";
import { enrollmentMix, report } from "../controllers/reportController.js";
import { ADMIN_ONLY, STAFF_ROLES } from "../constants/roles.js";
import { requireAuth } from "../middlewares/authenticate.js";
import { allowRoles } from "../middlewares/authorize.js";

/** Relatórios que expõem dados financeiros: restritos ao administrador. */
const ADMIN_ONLY_REPORTS = ["financial"];

const authorizeReportType = (req, res, next) =>
  ADMIN_ONLY_REPORTS.includes(req.params.type) ? allowRoles(...ADMIN_ONLY)(req, res, next) : next();

const router = Router();

router.use(requireAuth, allowRoles(...STAFF_ROLES));
router.get("/enrollment-mix", enrollmentMix);
router.get("/:type", authorizeReportType, report);

export default router;
