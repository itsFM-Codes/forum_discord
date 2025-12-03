import { Events, Message } from 'discord.js';
import { automod } from '../services/automod.js';
import { logger } from '../lib/logger.js';

export default {
  name: Events.MessageCreate,
  async execute(message: Message) {
    // Ignore bots
    if (message.author.bot) return;

    // Ignore DMs
    if (!message.guild) return;

    try {
      await automod.checkMessage(message);
    } catch (error) {
      logger.error('Error in auto-moderation:', error);
    }
  },
};
