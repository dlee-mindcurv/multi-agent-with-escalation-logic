import "dotenv/config";
import { runResearch } from "./coordinator.js";

async function main() {
  const question = "2024 market growth rate for analytics platforms";

  // Parallel
  const par = await runResearch(question, { parallel: true });
  // Sequential for comparison
  const seq = await runResearch(question, { parallel: false });

  console.log(`parallel run: ${par.totalLatencyMs}ms`);
  console.log(`sequential  : ${seq.totalLatencyMs}ms`);
  console.log("\nReport:");
  console.log(JSON.stringify(par.report, null, 2));
}
main().catch(e => { console.error(e); process.exit(1); });
