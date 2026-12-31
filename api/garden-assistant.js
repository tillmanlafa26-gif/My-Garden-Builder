import gardenAssistantHandler from "../backend/handlers/gardenAssistant.js";
import { withCors } from "../backend/lib/cors.js";

export default withCors(gardenAssistantHandler);
