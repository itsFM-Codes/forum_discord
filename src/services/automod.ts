import { Message } from 'discord.js';
import { db, AutoModConfig } from './database.js';
import { logger } from '../lib/logger.js';
import { loggingService } from './logging.js';

class AutoModService {
  private messageCache = new Map<string, { count: number; timestamp: number; content: Set<string> }>();

  async checkMessage(message: Message): Promise<boolean> {
    if (!message.guild) return false;

    const settings = await db.getGuildSettings(message.guild.id);
    if (!settings?.automodEnabled) return false;

    const config = await db.getAutoModConfig(message.guild.id);

    // Check various rules
    if (await this.checkSpam(message, config)) return true;
    if (await this.checkInvites(message, config)) return true;
    if (await this.checkBadWords(message, config)) return true;
    if (await this.checkCaps(message, config)) return true;
    if (await this.checkMentions(message, config)) return true;

    return false;
  }

  private async checkSpam(message: Message, config: AutoModConfig): Promise<boolean> {
    if (!config.spam?.enabled) return false;

    const userId = message.author.id;
    const now = Date.now();
    const cacheKey = `${message.guild!.id}-${userId}`;

    let userData = this.messageCache.get(cacheKey);

    if (!userData || now - userData.timestamp > config.spam.timeWindow * 1000) {
      userData = { count: 0, timestamp: now, content: new Set() };
      this.messageCache.set(cacheKey, userData);
    }

    userData.count++;
    userData.content.add(message.content.toLowerCase());

    // Check message frequency
    if (userData.count > config.spam.messageLimit) {
      await this.handleViolation(message, 'Spam detected');
      this.messageCache.delete(cacheKey);
      return true;
    }

    // Check for repeated content
    if (userData.content.size === 1 && userData.count > 3) {
      await this.handleViolation(message, 'Repeated message spam');
      this.messageCache.delete(cacheKey);
      return true;
    }

    // Clean old entries
    setTimeout(
      () => {
        const current = this.messageCache.get(cacheKey);
        if (current && config.spam && now - current.timestamp > config.spam.timeWindow * 1000) {
          this.messageCache.delete(cacheKey);
        }
      },
      config.spam?.timeWindow ? config.spam.timeWindow * 1000 : 5000
    );

    return false;
  }

  private async checkInvites(message: Message, config: AutoModConfig): Promise<boolean> {
    if (!config.invites?.enabled) return false;

    const inviteRegex = /(https?:\/\/)?(www\.)?(discord\.(gg|io|me|li)|discordapp\.com\/invite)\/.+/gi;
    const matches = message.content.match(inviteRegex);

    if (matches) {
      // Check whitelist
      if (config.invites.whitelist && config.invites.whitelist.length > 0) {
        const isWhitelisted = matches.some(invite => config.invites!.whitelist.some(wl => invite.includes(wl)));
        if (isWhitelisted) return false;
      }

      await this.handleViolation(message, 'Unauthorized invite link');
      return true;
    }

    return false;
  }

  private async checkBadWords(message: Message, config: AutoModConfig): Promise<boolean> {
    if (!config.badWords?.enabled || !config.badWords.words.length) return false;

    const content = message.content.toLowerCase();
    const foundWord = config.badWords.words.find(word => content.includes(word.toLowerCase()));

    if (foundWord) {
      await this.handleViolation(message, 'Inappropriate language');
      return true;
    }

    return false;
  }

  private async checkCaps(message: Message, config: AutoModConfig): Promise<boolean> {
    if (!config.caps?.enabled) return false;
    if (message.content.length < 10) return false; // Ignore short messages

    const upperCount = (message.content.match(/[A-Z]/g) || []).length;
    const letterCount = (message.content.match(/[A-Za-z]/g) || []).length;

    if (letterCount === 0) return false;

    const capsPercentage = (upperCount / letterCount) * 100;

    if (capsPercentage > config.caps.percentage) {
      await this.handleViolation(message, 'Excessive caps');
      return true;
    }

    return false;
  }

  private async checkMentions(message: Message, config: AutoModConfig): Promise<boolean> {
    if (!config.mentions?.enabled) return false;

    const mentionCount = message.mentions.users.size + message.mentions.roles.size;

    if (mentionCount > config.mentions.maxMentions) {
      await this.handleViolation(message, 'Mention spam');
      return true;
    }

    return false;
  }

  private async handleViolation(message: Message, reason: string): Promise<void> {
    try {
      // Delete the message
      await message.delete();

      // Create infraction
      await db.createInfraction({
        guildId: message.guild!.id,
        userId: message.author.id,
        moderatorId: message.client.user.id,
        type: 'automod',
        reason: `AutoMod: ${reason}`,
      });

      // Send warning to user (DM or channel)
      try {
        await message.author.send(
          `Your message in **${message.guild!.name}** was removed by auto-moderation: ${reason}`
        );
      } catch {
        // DMs disabled, send to channel
        if (message.channel && 'send' in message.channel) {
          const warning = await message.channel.send(`${message.author}, your message was removed: ${reason}`);
          setTimeout(() => {
            void warning.delete().catch(() => {});
          }, 5000);
        }
      }

      logger.info(`AutoMod: Removed message from ${message.author.tag} in ${message.guild!.name}: ${reason}`);

      // Log to mod channel
      await loggingService.logAutoModAction(message.guild!, message.author, 'Message Deleted', reason, message.content);
    } catch (error) {
      logger.error('Failed to handle automod violation:', error);
    }
  }
}

export const automod = new AutoModService();
