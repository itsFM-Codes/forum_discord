import { Events } from 'discord.js';
import { logger } from '../lib/logger.js';

export default {
  name: Events.ClientReady,
  once: true,
  execute(client: any) {
    logger.info(`✅ Bot logged in as ${client.user.tag}`);
    logger.info(`📊 Serving ${client.guilds.cache.size} guilds`);

    // Set bot status
    client.user.setPresence({
      activities: [{ name: 'over forum channels', type: 3 }], // Type 3 = WATCHING
      status: 'online',
    });
  },
};
