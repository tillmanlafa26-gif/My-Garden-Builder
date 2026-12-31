import gardenVisionHandler from "../backend/handlers/gardenVision.js";
import { withCors } from "../backend/lib/cors.js";

export default withCors(gardenVisionHandler);
