import { execSync } from "node:child_process";
import { writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";

// Individual metric removal actions
const actions = {
  m7: () => {
    // Mutation Kill Rate %
    const workflowPath = ".github/workflows/mutation.yml";
    if (existsSync(workflowPath)) unlinkSync(workflowPath);
  },
  m6: () => {
    // Semantic Integrity Check
    const compliancePath = "COMPLIANCE.md";
    if (existsSync(compliancePath)) {
      let content = readFileSync(compliancePath, "utf8");
      content = content.replace(/## Stryker Mutation Testing Compliance[\s\S]*/g, "## Stryker Mutation Testing Compliance\nOmitted.");
      writeFileSync(compliancePath, content);
    }
  },
  m5: () => {
    // Change Resilience Testing
    const testPath = "test/lib/auth.test.ts";
    if (existsSync(testPath)) {
      let content = readFileSync(testPath, "utf8");
      content = content.replace(/describe\(['"]lib\/auth\.ts env var overrides[\s\S]*?\}\);/g, "/* Env var override tests omitted */");
      writeFileSync(testPath, content);
    }
  },
  m4: () => {
    // Boundary Mutant Analysis
    const testPath = "test/lib/validate.test.ts";
    if (existsSync(testPath)) {
      let content = readFileSync(testPath, "utf8");
      content = content.replace(/it\(['"]rejects a name one character over[\s\S]*?\}\);/g, "/* Boundary validation tests omitted */");
      content = content.replace(/it\(['"]accepts a name at exactly the max[\s\S]*?\}\);/g, "/* Boundary validation tests omitted */");
      writeFileSync(testPath, content);
    }
  },
  m3: () => {
    // Weak Spot Localization
    const configPath = "stryker.conf.json";
    if (existsSync(configPath)) {
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      config.reporters = ["clear-text", "progress"];
      writeFileSync(configPath, JSON.stringify(config, null, 2));
    }
  },
  m2: () => {
    // Test Rigor Assessment
    const configPath = "stryker.conf.json";
    if (existsSync(configPath)) {
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      delete config.thresholds;
      writeFileSync(configPath, JSON.stringify(config, null, 2));
    }
  },
  m1: () => {
    // Logic Error Sensitivity
    if (existsSync("stryker.conf.json")) unlinkSync("stryker.conf.json");
  }
};

const METRIC_NAMES = [
  "Logic Error Sensitivity",       // 1
  "Test Rigor Assessment",         // 2
  "Weak Spot Localization",        // 3
  "Boundary Mutant Analysis",      // 4
  "Change Resilience Testing",     // 5
  "Semantic Integrity Check",      // 6
  "Mutation Kill Rate %"           // 7
];

const CUMULATIVE_BRANCH_MATRIX = [
  { branch: "branch-8", omittedIndices: [6, 5], actionKeys: ["m7", "m6"] },
  { branch: "branch-9", omittedIndices: [6, 5, 4], actionKeys: ["m7", "m6", "m5"] },
  { branch: "branch-10", omittedIndices: [6, 5, 4, 3], actionKeys: ["m7", "m6", "m5", "m4"] },
  { branch: "branch-11", omittedIndices: [6, 5, 4, 3, 2], actionKeys: ["m7", "m6", "m5", "m4", "m3"] },
  { branch: "branch-12", omittedIndices: [6, 5, 4, 3, 2, 1], actionKeys: ["m7", "m6", "m5", "m4", "m3", "m2"] },
  { branch: "branch-13", omittedIndices: [6, 5, 4, 3, 2, 1, 0], actionKeys: ["m7", "m6", "m5", "m4", "m3", "m2", "m1"] }
];

function runCmd(cmd) {
  try {
    return execSync(cmd, { encoding: "utf-8", cwd: process.cwd(), stdio: "pipe" });
  } catch (err) {
    console.error(`Error running command: ${cmd}\n`, err.message);
    return null;
  }
}

console.log("=== CREATING & PUSHING CUMULATIVE MUTATION GAP BRANCHES (8-13) ===\n");

runCmd("git checkout -f main");

const results = [];

for (const entry of CUMULATIVE_BRANCH_MATRIX) {
  const omittedMetrics = entry.omittedIndices.map(idx => METRIC_NAMES[idx]);
  const coveredMetrics = METRIC_NAMES.filter((_, idx) => !entry.omittedIndices.includes(idx));

  console.log(`\n--------------------------------------------------`);
  console.log(`Creating branch: ${entry.branch} (Omitted: ${omittedMetrics.join(", ")})`);

  // Checkout clean branch from main
  runCmd(`git checkout -f -B ${entry.branch} main`);

  // Apply cumulative omission actions
  entry.actionKeys.forEach(key => {
    actions[key]();
  });

  // Create manifest file
  const manifest = {
    branch: entry.branch,
    omittedMetrics,
    metricsCovered: coveredMetrics,
    createdAt: new Date().toISOString()
  };
  writeFileSync("gap_manifest.json", JSON.stringify(manifest, null, 2));

  // Commit changes
  runCmd("git add -A");
  runCmd(`git commit -m "feat(gap-test): create ${entry.branch} with ${omittedMetrics.length} omitted metrics"`);

  // Push to remote
  console.log(`Pushing branch ${entry.branch} to origin...`);
  const pushRes = runCmd(`git push -f origin ${entry.branch}`);

  if (pushRes !== null) {
    console.log(`✅ Branch ${entry.branch} is successfully live on remote!`);
    results.push({ branch: entry.branch, omittedCount: omittedMetrics.length, status: "✅ SUCCESS" });
  } else {
    console.log(`❌ Branch ${entry.branch} push failed.`);
    results.push({ branch: entry.branch, omittedCount: omittedMetrics.length, status: "❌ FAILED" });
  }
}

// Revert to main
runCmd("git checkout -f main");

console.log("\n=======================================================");
console.log("🎉 ALL CUMULATIVE GAP BRANCHES (8-13) CREATED & PUSHED!");
console.log("=======================================================\n");
console.table(results);
