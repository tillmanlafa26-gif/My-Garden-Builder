import healthHandler from "../backend/handlers/health.js";
import { withCors } from "../backend/lib/cors.js";

export default withCors(healthHandler);
