import plantsHandler from "../backend/handlers/plants.js";
import { withCors } from "../backend/lib/cors.js";

export default withCors(plantsHandler);
