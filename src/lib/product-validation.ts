import { z } from "zod";

export const productPriceFilsSchema = z.number().int().positive();
