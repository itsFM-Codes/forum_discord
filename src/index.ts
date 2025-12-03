import { Client, Collection, GatewayIntentBits, Partials, Events } from 'discord.js';
import { readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { config } from 'dotenv';
import { logger } from './lib/logger.js';
import { prisma } from './services/database.js';
import { scheduler } from './services/scheduler.js';

config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface Command {
  data: any;
  execute: (interaction: any) => Promise<void>;
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

// Command collection
(client as any).commands = new Collection<string, Command>();

// Load commands
async function loadCommands() {
  const commandsPath = join(__dirname, 'commands');
  const commandFolders = readdirSync(commandsPath);

  for (const folder of commandFolders) {
    const folderPath = join(commandsPath, folder);
    const commandFiles = readdirSync(folderPath).filter(file => file.endsWith('.js') || file.endsWith('.ts'));

    for (const file of commandFiles) {
      const filePath = join(folderPath, file);
      try {
        // Convert Windows path to file:// URL
        const fileUrl = new URL(`file:///${filePath.replace(/\\/g, '/')}`).href;
        const command = await import(fileUrl);
        if ('data' in command.default && 'execute' in command.default) {
          (client as any).commands.set(command.default.data.name, command.default);
          logger.debug(`Loaded command: ${command.default.data.name}`);
        }
      } catch (error) {
        logger.error(`Failed to load command from ${filePath}:`, error);
      }
    }
  }
}

// Load events
async function loadEvents() {
  const eventsPath = join(__dirname, 'events');
  const eventFiles = readdirSync(eventsPath).filter(file => file.endsWith('.js') || file.endsWith('.ts'));

  for (const file of eventFiles) {
    const filePath = join(eventsPath, file);
    try {
      // Convert Windows path to file:// URL
      const fileUrl = new URL(`file:///${filePath.replace(/\\/g, '/')}`).href;
      const event = await import(fileUrl);
      if (event.default.once) {
        client.once(event.default.name, (...args) => event.default.execute(...args));
      } else {
        client.on(event.default.name, (...args) => event.default.execute(...args));
      }
      logger.debug(`Loaded event: ${event.default.name}`);
    } catch (error) {
      logger.error(`Failed to load event from ${filePath}:`, error);
    }
  }
}

// Initialize bot
async function start() {
  try {
    logger.info('Starting bot...');

    await loadCommands();
    logger.info(`Loaded ${(client as any).commands.size} commands`);

    await loadEvents();
    logger.info('Loaded events');

    await client.login(process.env.DISCORD_TOKEN);

    // Initialize scheduler after login
    client.once(Events.ClientReady, () => {
      scheduler.init(client);
    });
  } catch (error) {
    logger.error('Failed to start bot:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', () => {
  void (async () => {
    try {
      logger.info('Shutting down...');
      await prisma.$disconnect();
      void client.destroy();
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  })();
});

process.on('SIGTERM', () => {
  void (async () => {
    try {
      logger.info('Shutting down...');
      await prisma.$disconnect();
      void client.destroy();
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  })();
});

void start();
