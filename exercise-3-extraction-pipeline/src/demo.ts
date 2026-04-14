import "dotenv/config";
import { extract, needsHumanReview } from "./extractor.js";

const sampleDoc = `
Invoice #INV-2026-0042
Vendor: Blue Ocean Analytics
Issued: 2026-01-15  Due: 2026-02-14
Line items:
  - Analytics dashboard license  1 x $450.00
  - Onboarding                    1 x $150.00
TOTAL: $600.00
PO#: PO-7781
`;

async function main() {
  const res = await extract(sampleDoc);
  if (!res.ok) {
    console.error("Extraction failed:", res.error);
    process.exit(1);
  }
  console.log(JSON.stringify(res.data, null, 2));
  const review = needsHumanReview(res.data!);
  console.log(review.review ? `⚠️  Needs human review: ${review.lowFields.join(", ")}` : "✅ All fields high-confidence");
  console.log(`(attempts=${res.attempts})`);
}

main().catch(e => { console.error(e); process.exit(1); });
