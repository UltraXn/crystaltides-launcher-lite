/**
 * 🧬 Stryker Orchestrator — Incremental Mutation Testing Pipeline for launcher-lite
 *
 * Discovers module <-> test pairs, partitions them into batches,
 * and runs Stryker sequentially with persistent state so execution can
 * be paused and resumed without losing progress.
 *
 * Usage:
 *   npx tsx scripts/stryker-orchestrator.ts                 # full run
 *   npx tsx scripts/stryker-orchestrator.ts --resume         # resume from last checkpoint
 *   npx tsx scripts/stryker-orchestrator.ts --status         # print current progress
 *   npx tsx scripts/stryker-orchestrator.ts --dry-run        # show plan without executing
 *   npx tsx scripts/stryker-orchestrator.ts --batch-size=2   # override batch size
 *   npx tsx scripts/stryker-orchestrator.ts --max-batches=1  # limit batches per session
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ModuleEntry {
  name: string;
  source: string;
  testDir: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
  killed?: number;
  survived?: number;
  timeout?: number;
  noCoverage?: number;
  score?: number;
  error?: string;
  completedAt?: string;
}

interface PipelineState {
  version: 1;
  createdAt: string;
  updatedAt: string;
  batchSize: number;
  totalModules: number;
  modules: ModuleEntry[];
}

// ─── Constants ──────────────────────────────────────────────────────────────

const ROOT = resolve(import.meta.dirname, '..');
const REPORTS_DIR = join(ROOT, 'reports', 'mutation');
const STATE_FILE = join(REPORTS_DIR, 'pipeline-state.json');
const STRYKER_TMP = join(ROOT, '.stryker-tmp');

const DEFAULT_BATCH_SIZE = 2;
const DEFAULT_MAX_BATCHES = Infinity;

// ─── CLI Parsing ────────────────────────────────────────────────────────────

function parseArgs(): {
  resume: boolean;
  status: boolean;
  dryRun: boolean;
  batchSize: number;
  maxBatches: number;
} {
  const args = process.argv.slice(2);
  return {
    resume: args.includes('--resume'),
    status: args.includes('--status'),
    dryRun: args.includes('--dry-run'),
    batchSize:
      Number(args.find((a) => a.startsWith('--batch-size='))?.split('=')[1]) || DEFAULT_BATCH_SIZE,
    maxBatches:
      Number(args.find((a) => a.startsWith('--max-batches='))?.split('=')[1]) ||
      DEFAULT_MAX_BATCHES,
  };
}

// ─── Discovery ──────────────────────────────────────────────────────────────

function discoverModules(): ModuleEntry[] {
  const entries: ModuleEntry[] = [
    {
      name: 'components-core',
      source: 'src/components/*.tsx',
      testDir: 'src/components/__tests__/*.test.tsx',
      status: 'pending',
    },
    {
      name: 'components-modals',
      source: 'src/components/modals/*.tsx',
      testDir: 'src/components/modals/__tests__/*.test.tsx',
      status: 'pending',
    },
    {
      name: 'components-hud-inspector',
      source: 'src/components/{hud,inspector,common}/**/*.tsx',
      testDir: 'src/components/{hud,inspector,common}/**/__tests__/*.test.tsx',
      status: 'pending',
    },
    {
      name: 'services-auth-core',
      source: 'src/services/{crystalAuthService,microsoftAuthService,offlineAuth,secureVault}.ts',
      testDir:
        'src/services/__tests__/{crystalAuthService,microsoftAuthService,secureVault}.test.ts',
      status: 'pending',
    },
    {
      name: 'services-launcher-ops',
      source: 'src/services/{launcherService,instanceService,modService,crashDoctorService}.ts',
      testDir: 'src/services/__tests__/{launcherService,modService,crashDoctorService}.test.ts',
      status: 'pending',
    },
    {
      name: 'store-and-utils',
      source: 'src/{store,utils}/**/*.{ts,tsx}',
      testDir: 'src/{store,utils}/**/__tests__/*.test.{ts,tsx}',
      status: 'pending',
    },
  ];

  return entries.sort((a, b) => a.name.localeCompare(b.name));
}

// ─── State Management ───────────────────────────────────────────────────────

function loadState(): PipelineState | null {
  if (!existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(readFileSync(STATE_FILE, 'utf-8')) as PipelineState;
  } catch {
    console.warn('⚠️  Corrupt state file — starting fresh');
    return null;
  }
}

function saveState(state: PipelineState): void {
  mkdirSync(REPORTS_DIR, { recursive: true });
  state.updatedAt = new Date().toISOString();
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function initOrResumeState(resume: boolean, batchSize: number): PipelineState {
  if (resume) {
    const existing = loadState();
    if (existing) {
      console.log(`🔄 Resuming pipeline from ${existing.updatedAt}`);
      console.log(
        `   Completed: ${existing.modules.filter((c) => c.status === 'completed').length}/${existing.totalModules}`,
      );
      return existing;
    }
    console.log('ℹ️  No existing state to resume — initializing fresh pipeline');
  }

  const modules = discoverModules();
  const state: PipelineState = {
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    batchSize,
    totalModules: modules.length,
    modules,
  };
  saveState(state);
  return state;
}

// ─── Stryker Execution ──────────────────────────────────────────────────────

function resolveStrykerBin(): string {
  const candidates = [
    resolve(ROOT, '../../node_modules/@stryker-mutator/core/bin/stryker.js'),
    resolve(ROOT, 'node_modules/@stryker-mutator/core/bin/stryker.js'),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return resolve(ROOT, '../../node_modules/@stryker-mutator/core/bin/stryker.js');
}

function runStrykerForModule(entry: ModuleEntry): void {
  const tempConfig = join(ROOT, 'stryker.batch.json');
  const tempVitestConfig = join(ROOT, 'vitest.batch.ts');

  const vitestConfigContent = `import baseConfig from './vitest.config.ts';

export default {
  ...baseConfig,
  test: {
    ...baseConfig.test,
    include: ['${entry.testDir}'],
  },
};
`;
  writeFileSync(tempVitestConfig, vitestConfigContent);

  const config = {
    $schema: '../../node_modules/@stryker-mutator/core/schema/stryker-schema.json',
    packageManager: 'npm',
    reporters: ['html', 'clear-text', 'progress', 'json'],
    testRunner: 'vitest',
    coverageAnalysis: 'perTest' as const,
    concurrency: 12,
    ignoreStatic: true,
    timeoutMS: 10000,
    timeoutFactor: 1.5,
    dryRunTimeoutMinutes: 10,
    checkers: [],
    mutator: {
      excludedMutations: ['StringLiteral'],
    },
    cleanTempDir: 'always' as const,
    mutate: [entry.source, '!**/*.test.ts', '!**/*.test.tsx', '!**/__tests__/**'],
    vitest: {
      configFile: 'vitest.batch.ts',
      related: false,
    },
    htmlReporter: {
      fileName: `reports/mutation/${entry.name}/index.html`,
    },
    jsonReporter: {
      fileName: `reports/mutation/${entry.name}/mutation.json`,
    },
  };

  writeFileSync(tempConfig, JSON.stringify(config, null, 2));

  const strykerBin = resolveStrykerBin();
  try {
    execFileSync(process.execPath, [strykerBin, 'run', 'stryker.batch.json'], {
      cwd: ROOT,
      stdio: 'inherit',
      timeout: 60 * 60 * 1000, // 60 min max per module
      env: {
        ...process.env,
        PATH: process.env.PATH || process.env.Path || '',
      },
    });
  } finally {
    try {
      rmSync(tempConfig, { force: true });
    } catch {
      /* ignore */
    }
    try {
      rmSync(tempVitestConfig, { force: true });
    } catch {
      /* ignore */
    }
    try {
      rmSync(STRYKER_TMP, { recursive: true, force: true });
    } catch {
      /* ignore */
    }
  }
}

function parseResults(entry: ModuleEntry): Partial<ModuleEntry> {
  const jsonPath = join(REPORTS_DIR, entry.name, 'mutation.json');
  if (!existsSync(jsonPath)) return {};

  try {
    const report = JSON.parse(readFileSync(jsonPath, 'utf-8'));
    const mutants = Object.values(
      report.files as Record<string, { mutants: { status: string }[] }>,
    ).flatMap((f) => f.mutants);

    const killed = mutants.filter((m) => m.status === 'Killed').length;
    const survived = mutants.filter((m) => m.status === 'Survived').length;
    const timeout = mutants.filter((m) => m.status === 'Timeout').length;
    const noCoverage = mutants.filter((m) => m.status === 'NoCoverage').length;
    const total = mutants.length;

    return {
      killed,
      survived,
      timeout,
      noCoverage,
      score: total > 0 ? Math.round(((killed + timeout) / total) * 100) : 0,
    };
  } catch {
    return {};
  }
}

// ─── Status Printing ────────────────────────────────────────────────────────

function printStatus(state: PipelineState): void {
  const completed = state.modules.filter((c) => c.status === 'completed');
  const failed = state.modules.filter((c) => c.status === 'failed');
  const pending = state.modules.filter((c) => c.status === 'pending');
  const skipped = state.modules.filter((c) => c.status === 'skipped');

  console.log('\n╔══════════════════════════════════════════════════════╗');
  console.log('║     🧬 Stryker Mutation Pipeline — launcher-lite     ║');
  console.log('╠══════════════════════════════════════════════════════╣');
  console.log(
    `║  Total:       ${String(state.totalModules).padStart(3)}                                    ║`,
  );
  console.log(
    `║  Completed:   ${String(completed.length).padStart(3)} ✅                                  ║`,
  );
  console.log(
    `║  Failed:      ${String(failed.length).padStart(3)} ❌                                  ║`,
  );
  console.log(
    `║  Pending:     ${String(pending.length).padStart(3)} ⏳                                  ║`,
  );
  console.log(
    `║  Skipped:     ${String(skipped.length).padStart(3)} ⏭️                                   ║`,
  );
  console.log('╚══════════════════════════════════════════════════════╝\n');

  if (completed.length > 0) {
    console.log('📊 Completed Modules:');
    for (const c of completed) {
      const scoreStr = c.score !== undefined ? `${c.score}%` : 'N/A';
      console.log(
        `   ${c.name.padEnd(28)} score: ${scoreStr.padStart(4)} | killed: ${c.killed ?? 0} | survived: ${c.survived ?? 0}`,
      );
    }
    console.log();
  }

  if (pending.length > 0) {
    console.log('⏳ Pending Modules:');
    for (const c of pending) {
      console.log(`   • ${c.name}`);
    }
    console.log();
  }
}

// ─── Main ───────────────────────────────────────────────────────────────────

function main(): void {
  const args = parseArgs();

  if (args.status) {
    const state = loadState();
    if (!state) {
      console.log('ℹ️  No pipeline state found. Run without --status to initialize.');
      process.exit(0);
    }
    printStatus(state);
    process.exit(0);
  }

  const state = initOrResumeState(args.resume, args.batchSize);

  if (args.dryRun) {
    console.log('\n🔍 DRY RUN — Execution Plan:');
    const pending = state.modules.filter((c) => c.status === 'pending');
    const batches: ModuleEntry[][] = [];
    for (let i = 0; i < pending.length; i += args.batchSize) {
      batches.push(pending.slice(i, i + args.batchSize));
    }
    batches.forEach((batch, idx) => {
      console.log(`\n  Batch ${idx + 1}/${batches.length}:`);
      batch.forEach((c) => console.log(`    • ${c.name} → ${c.source}`));
    });
    console.log(
      `\n  Total: ${pending.length} pending modules in ${batches.length} batches of ${args.batchSize}\n`,
    );
    process.exit(0);
  }

  const pending = state.modules.filter((c) => c.status === 'pending');
  if (pending.length === 0) {
    console.log('🎉 All modules have been processed! Check reports in reports/mutation/');
    printStatus(state);
    process.exit(0);
  }

  const batchCount = Math.min(Math.ceil(pending.length / args.batchSize), args.maxBatches);
  console.log(`\n🚀 Starting mutation run: ${batchCount} batch(es) of size ${args.batchSize}\n`);

  let processedInSession = 0;

  for (let b = 0; b < batchCount; b++) {
    const currentBatch = state.modules
      .filter((c) => c.status === 'pending')
      .slice(0, args.batchSize);

    if (currentBatch.length === 0) break;

    console.log(
      `\n📦 Batch ${b + 1}/${batchCount} (${currentBatch.map((c) => c.name).join(', ')})`,
    );
    console.log('─'.repeat(50));

    for (const entry of currentBatch) {
      console.log(`\n🧬 Running Stryker on: ${entry.name}`);
      entry.status = 'in_progress';
      saveState(state);

      try {
        runStrykerForModule(entry);
        entry.status = 'completed';
        entry.completedAt = new Date().toISOString();
        Object.assign(entry, parseResults(entry));
        console.log(`✅ ${entry.name} completed — Score: ${entry.score ?? 'N/A'}%`);
      } catch (err) {
        entry.status = 'failed';
        entry.error = err instanceof Error ? err.message : String(err);
        console.error(`❌ ${entry.name} failed:`, entry.error);
      }

      saveState(state);
      processedInSession++;
    }
  }

  console.log(`\n🏁 Session complete — processed ${processedInSession} module(s)`);
  printStatus(state);
}

main();
