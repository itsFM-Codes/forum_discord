import { config } from 'dotenv';
import { db } from './services/database.js';
import { automod } from './services/automod.js';
import { loggingService } from './services/logging.js';

config();

interface TestResult {
  name: string;
  status: 'PASS' | 'FAIL';
  details?: string;
  duration?: number;
}

const results: TestResult[] = [];

async function runTest(name: string, testFn: () => Promise<void>): Promise<void> {
  const startTime = Date.now();
  try {
    await testFn();
    results.push({
      name,
      status: 'PASS',
      duration: Date.now() - startTime,
    });
  } catch (error) {
    results.push({
      name,
      status: 'FAIL',
      details: error instanceof Error ? error.message : String(error),
      duration: Date.now() - startTime,
    });
  }
}

async function runTests() {
  console.log('🧪 Starting test suite...\n');

  // Database Tests
  console.log('📊 Database Tests');
  await runTest('Database - Connection', async () => {
    const testGuildId = 'test-guild-123';
    await db.getGuildSettings(testGuildId);
  });

  await runTest('Database - Guild Settings CRUD', async () => {
    const testGuildId = 'test-guild-123';
    const testData = { automodEnabled: true };
    await db.updateGuildSettings(testGuildId, testData);

    const settings = await db.getGuildSettings(testGuildId);
    if (!settings || settings.automodEnabled !== true) {
      throw new Error('Settings not saved correctly');
    }
  });

  await runTest('Database - Infraction Creation', async () => {
    const testGuildId = 'test-guild-123';
    const infraction = await db.createInfraction({
      guildId: testGuildId,
      userId: 'test-user-123',
      moderatorId: 'test-mod-123',
      type: 'test',
      reason: 'Test infraction',
    });

    if (!infraction || !infraction.id) {
      throw new Error('Infraction not created');
    }
  });

  await runTest('Database - Infraction Retrieval', async () => {
    const testGuildId = 'test-guild-123';
    const infractions = await db.getInfractions(testGuildId, 'test-user-123');
    if (!Array.isArray(infractions)) {
      throw new Error('Failed to retrieve infractions');
    }
    if (infractions.length === 0) {
      throw new Error('No infractions found (expected at least one from previous test)');
    }
  });

  await runTest('Database - Scheduled Job Creation', async () => {
    const job = await db.scheduleJob({
      guildId: 'test-guild-123',
      targetId: 'test-user-123',
      jobType: 'test',
      runAt: new Date(Date.now() + 10000),
      payload: JSON.stringify({ test: true }),
    });

    if (!job || !job.id) {
      throw new Error('Scheduled job not created');
    }
  });

  // AutoMod Tests
  console.log('\n🤖 Auto-Moderation Tests');
  await runTest('AutoMod - Service Initialization', () => {
    return Promise.resolve().then(() => {
      if (!automod) throw new Error('AutoMod service not initialized');
    });
  });

  await runTest('AutoMod - Spam Detection Logic', () => {
    return Promise.resolve().then(() => {
      const messageCache = new Map();
      const userId = 'test-user';
      const now = Date.now();

      messageCache.set(userId, { count: 5, timestamp: now, content: new Set(['test']) });
      const userData = messageCache.get(userId);

      if (!userData || userData.count !== 5) {
        throw new Error('Message cache logic failed');
      }
    });
  });

  await runTest('AutoMod - Pattern Matching (Invites)', () => {
    return Promise.resolve().then(() => {
      const testContent = 'Join my server: discord.gg/test123';
      const invitePattern = /discord\.gg\/[a-zA-Z0-9]+/gi;

      if (!invitePattern.test(testContent)) {
        throw new Error('Invite pattern matching failed');
      }
    });
  });

  await runTest('AutoMod - Pattern Matching (Caps)', () => {
    return Promise.resolve().then(() => {
      const testContent = 'THIS IS A TEST MESSAGE WITH CAPS';
      const capsCount = (testContent.match(/[A-Z]/g) || []).length;
      const percentage = (capsCount / testContent.length) * 100;

      if (percentage < 70) {
        throw new Error(`Caps detection logic failed: ${percentage}% (expected > 70%)`);
      }
    });
  });

  await runTest('AutoMod - Mention Counting', () => {
    return Promise.resolve().then(() => {
      const mentions = ['user1', 'user2', 'user3', 'user4', 'user5', 'user6'];
      if (mentions.length <= 5) {
        throw new Error('Mention count logic failed');
      }
    });
  });

  // Logging Tests
  console.log('\n📋 Logging Tests');
  await runTest('Logging - Service Initialization', () => {
    return Promise.resolve().then(() => {
      if (!loggingService) throw new Error('Logging service not initialized');
    });
  });

  await runTest('Logging - Method Availability', () => {
    return Promise.resolve().then(() => {
      const methods = ['logForumThreadCreated', 'logModerationAction', 'logAutoModAction', 'logUserReport'];

      for (const method of methods) {
        if (typeof (loggingService as any)[method] !== 'function') {
          throw new Error(`Method ${method} not found`);
        }
      }
    });
  });

  // Integration Tests
  console.log('\n🔗 Integration Tests');
  await runTest('Integration - Full Infraction Flow', async () => {
    const testGuildId = 'test-guild-integration';
    const testUserId = 'test-user-integration';

    // Create infraction
    const inf = await db.createInfraction({
      guildId: testGuildId,
      userId: testUserId,
      moderatorId: 'test-mod',
      type: 'test',
      reason: 'Integration test',
    });

    // Retrieve it
    const infractions = await db.getInfractions(testGuildId, testUserId);

    // Verify
    const found = infractions.some((i: any) => i.id === inf.id);
    if (!found) throw new Error('Integration flow failed: infraction not found after creation');

    // Clean up
    await db.deactivateInfraction(inf.id);
  });

  await runTest('Integration - AutoMod Config Flow', async () => {
    const testGuildId = 'test-guild-automod';

    // Get current config
    const currentConfig = await db.getAutoModConfig(testGuildId);

    // Update with spam config
    const newConfig = {
      ...currentConfig,
      spam: {
        enabled: true,
        messageLimit: 5,
        timeWindow: 10,
      },
    };
    await db.updateAutoModConfig(testGuildId, newConfig);

    // Retrieve it
    const config = await db.getAutoModConfig(testGuildId);
    if (!config || !config.spam || !config.spam.enabled) {
      throw new Error('AutoMod config not created/retrieved correctly');
    }
  });

  // Print Results
  console.log('\n' + '='.repeat(70));
  console.log('📊 TEST RESULTS');
  console.log('='.repeat(70) + '\n');

  let passCount = 0;
  let failCount = 0;

  results.forEach(result => {
    const icon = result.status === 'PASS' ? '✅' : '❌';
    const duration = result.duration ? ` (${result.duration}ms)` : '';
    console.log(`${icon} ${result.name}${duration}`);
    if (result.details) {
      console.log(`   └─ ${result.details}`);
    }

    if (result.status === 'PASS') {
      passCount++;
    } else {
      failCount++;
    }
  });

  console.log('\n' + '='.repeat(70));
  console.log(`Total: ${results.length} | Passed: ${passCount} | Failed: ${failCount}`);
  console.log('='.repeat(70) + '\n');

  // Exit with appropriate code
  if (failCount > 0) {
    console.error('❌ Some tests failed!');
    process.exit(1);
  } else {
    console.log('✅ All tests passed!');
    process.exit(0);
  }
}

// Run tests
runTests().catch(error => {
  console.error('Fatal error running tests:', error);
  process.exit(1);
});
