import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

export const publishResultsValidator = zodValidator(z.object({}));
