#!/usr/bin/env node

import { Command } from 'commander';
import fs from 'fs-extra';
import path from 'path';
import spawn from 'cross-spawn';

const program = new Command();

// The central target endpoint containing the components' location mappings
// Ensure YOUR_GITHUB_USERNAME reflects the exact path hosting your main repository
const REGISTRY_URL =
  'https://raw.githubusercontent.com/devtechkamal/wdc-ui-react/main/registry.json';

program
  .name('wdc')
  .description('Custom CLI to fetch UI components directly from the wdc-ui-react core workspace')
  .version('1.0.0');

program
  .command('add')
  .description('Inject a specific component into your local project workspace')
  .argument('<component>', 'Name of the target component to pull down')
  .action(async (componentName) => {
    try {
      console.log(`🔍 Contacting remote wdc-ui-react ecosystem...`);
      const response = await fetch(REGISTRY_URL);
      if (!response.ok) throw new Error('Could not fetch the component manifest sheet.');

      const registry = await response.json();
      const targetComponent = registry.components.find(
        (c) => c.name === componentName.toLowerCase(),
      );

      if (!targetComponent) {
        console.error(
          `❌ Component "${componentName}" could not be found in your remote master registry.`,
        );
        process.exit(1);
      }

      // 1. Process files downloading loop
      for (const file of targetComponent.files) {
        const fileUrl = `${registry.baseUrl}/${file.path}`;
        console.log(`📥 Downloading source engine code for: ${componentName}...`);

        const fileResponse = await fetch(fileUrl);
        if (!fileResponse.ok) throw new Error(`Failed to download raw file data from: ${fileUrl}`);

        const rawCodeText = await fileResponse.text();

        // Target placement resolution maps straight into the consumer project's local directory
        const destinationPath = path.join(process.cwd(), 'src', file.target);

        await fs.ensureDir(path.dirname(destinationPath));
        await fs.writeFile(destinationPath, rawCodeText, 'utf8');
        console.log(`✅ Code successfully injected into: src/${file.target}`);
      }

      // 2. Resolve and execute local package management installs
      if (targetComponent.dependencies && targetComponent.dependencies.length > 0) {
        console.log(
          `📦 Injecting required runtime ecosystem dependencies: ${targetComponent.dependencies.join(', ')}...`,
        );

        // Auto-detect whether consumer uses npm or pnpm locks
        const usePnpm = fs.existsSync(path.join(process.cwd(), 'pnpm-lock.yaml'));
        const packageManager = usePnpm ? 'pnpm' : 'npm';
        const executeArgs = usePnpm
          ? ['add', ...targetComponent.dependencies]
          : ['install', ...targetComponent.dependencies];

        const installExecution = spawn.sync(packageManager, executeArgs, { stdio: 'inherit' });
        if (installExecution.error) throw installExecution.error;
      }

      console.log(
        `🎉 Process finished! Component "${componentName}" is ready for local consumption and adjustments.`,
      );
    } catch (err) {
      console.error(`❌ Critical runtime installation interruption:`, err.message);
    }
  });

program.parse(process.argv);
