/** Curricula a student can pick in setup or Settings. Stored in profiles.curriculum. */
export const CURRICULA = [
  { id: "cambridge", name: "Cambridge", sub: "IGCSE, O Level, A Level" },
  { id: "edexcel", name: "Pearson Edexcel", sub: "International GCSE, IAL" },
  { id: "national_bd", name: "National (Bangla / English version)", sub: "SSC, HSC" },
  { id: "ib", name: "IB", sub: "MYP, Diploma" },
  { id: "other", name: "Something else", sub: "Any other school system" },
] as const;
export type Curriculum = (typeof CURRICULA)[number]["id"];
