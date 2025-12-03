import { Events, ThreadChannel, ChannelType } from 'discord.js';
import { loggingService } from '../services/logging.js';
import { logger } from '../lib/logger.js';

export default {
  name: Events.ThreadCreate,
  async execute(thread: ThreadChannel) {
    try {
      // Only log forum threads
      if (!thread.parent || thread.parent.type !== ChannelType.GuildForum) return;

      // Get the creator (thread.ownerId)
      const creator = await thread.guild.members.fetch(thread.ownerId || thread.id);

      await loggingService.logForumThreadCreated(thread, creator);
      logger.debug(`Logged forum thread creation: ${thread.name} in ${thread.guild.name}`);
    } catch (error) {
      logger.error('Error in threadCreate event:', error);
    }
  },
};
