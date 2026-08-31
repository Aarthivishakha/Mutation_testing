import { execSync } from "node:child_process";
import { writeFileSync, readFileSync, unlinkSync, existsSync } from "node:fs";
import path from "node:path";

const GAP_BRANCH_MATRIX = [
  {
    branch: "branch-1",
    omitted: "Mutation Kill Rate %",
    action: () => {
      // Remove stryker nightly workflow
      const workflowPath = ".github/workflows/mutation.yml";
      if (existsSync(workflowPath)) {
        unlinkSync(workflowPath);
      }
    }
  },
  {
    branch: "branch-2",
    omitted: "Semantic Integrity Check",
    action: () => {
      // Modify COMPLIANCE.md to remove accepted survivors notes
      const compliancePath = "COMPLIANCE.md";
      if (existsSync(compliancePath)) {
        let content = readFileSync(compliancePath, "utf8");
        content = content.replace(/## Stryker Mutation Testing Compliance[\s\S]*/g, "## Stryker Mutation Testing Compliance\nOmitted.");
        writeFileSync(compliancePath, content);
      }
    }
  },
  {
    branch: "branch-3",
    omitted: "Change Resilience Testing",
    action: () => {
      // Revert credentials testing in auth.test.ts
      const testPath = "test/lib/auth.test.ts";
      if (existsSync(testPath)) {
        let content = readFileSync(testPath, "utf8");
        content = content.replace(/describe\(['"]lib\/auth\.ts env var overrides[\s\S]*?\}\);/g, "/* Env var override tests omitted */");
        writeFileSync(testPath, content);
      }
    }
  },
  {
    branch: "branch-4",
    omitted: "Boundary Mutant Analysis",
    action: () => {
      // Revert limit checks in validate.test.ts
      const testPath = "test/lib/validate.test.ts";
      if (existsSync(testPath)) {
        let content = readFileSync(testPath, "utf8");
        content = content.replace(/it\(['"]rejects a name one character over[\s\S]*?\}\);/g, "/* Boundary validation tests omitted */");
        content = content.replace(/it\(['"]accepts a name at exactly the max[\s\S]*?\}\);/g, "/* Boundary validation tests omitted */");
        writeFileSync(testPath, content);
      }
    }
  },
  {
    branch: "branch-5",
    omitted: "Weak Spot Localization",
    action: () => {
      // Remove html and json reporters from stryker.conf.json
      const configPath = "stryker.conf.json";
      if (existsSync(configPath)) {
        const config = JSON.parse(readFileSync(configPath, "utf8"));
        config.reporters = ["clear-text", "progress"];
        writeFileSync(configPath, JSON.stringify(config, null, 2));
      }
    }
  },
  {
    branch: "branch-6",
    omitted: "Test Rigor Assessment",
    action: () => {
      // Remove thresholds from stryker.conf.json
      const configPath = "stryker.conf.json";
      if (existsSync(configPath)) {
        const config = JSON.parse(readFileSync(configPath, "utf8"));
        delete config.thresholds;
        writeFileSync(configPath, JSON.stringify(config, null, 2));
      }
    }
  },
  {
    branch: "branch-7",
    omitted: "Logic Error Sensitivity",
    action: () => {
      // Delete stryker.conf.json completely
      if (existsSync("stryker.conf.json")) {
        unlinkSync("stryker.conf.json");
      }
    }
  }
];

function runCmd(cmd) {
  try {
    return execSync(cmd, { encoding: "utf-8", cwd: process.cwd(), stdio: "pipe" });
  } catch (err) {
    console.error(`Error running command: ${cmd}\n`, err.message);
    return null;
  }
}

console.log("=== CREATING & PUSHING 7 MUTATION TESTING GAP BRANCHES ===\n");

runCmd("git checkout -f main");

const results = [];

for (const entry of GAP_BRANCH_MATRIX) {
  console.log(`\n--------------------------------------------------`);
  console.log(`Creating branch: ${entry.branch} (Omitted: ${entry.omitted})...`);

  // Checkout clean branch from main
  runCmd(`git checkout -f -B ${entry.branch} main`);

  // Apply changes
  entry.action();

  // Create manifest file
  const manifest = {
    branch: entry.branch,
    omittedMetric: entry.omitted,
    metricsCovered: [
      "Logic Error Sensitivity",
      "Test Rigor Assessment",
      "Weak Spot Localization",
      "Boundary Mutant Analysis",
      "Change Resilience Testing",
      "Semantic Integrity Check",
      "Mutation Kill Rate %"
    ].filter(m => m !== entry.omitted),
    createdAt: new Date().toISOString()
  };
  writeFileSync("gap_manifest.json", JSON.stringify(manifest, null, 2));

  // Git commit
  runCmd("git add -A");
  runCmd(`git commit -m "feat(gap-test): omit mutation metric ${entry.omitted} for evaluation"`);

  // Push to remote
  console.log(`Pushing branch ${entry.branch} to origin...`);
  const pushRes = runCmd(`git push -f origin ${entry.branch}`);

  if (pushRes !== null) {
    console.log(`✅ Branch ${entry.branch} is successfully live on remote!`);
    results.push({ branch: entry.branch, omitted: entry.omitted, status: "✅ SUCCESS" });
  } else {
    console.log(`❌ Branch ${entry.branch} push failed.`);
    results.push({ branch: entry.branch, omitted: entry.omitted, status: "❌ FAILED" });
  }
}

// Revert to main
runCmd("git checkout -f main");

console.log("\n=======================================================");
console.log("🎉 ALL 7 PROGRESSIVE GAP BRANCHES CREATED AND PUSHED!");
console.log("=======================================================\n");
console.table(results);
