import { EmbedBuilder, TextChannel, Guild, User, GuildMember, ThreadChannel } from 'discord.js';
import { db } from './database.js';
import { logger } from '../lib/logger.js';

export class LoggingService {
  async logForumThreadCreated(thread: ThreadChannel, creator: User | GuildMember) {
    try {
      const settings = await db.getGuildSettings(thread.guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await thread.guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('📝 Forum Thread Created')
        .setDescription(`A new thread was created in ${thread.parent?.toString()}`)
        .addFields(
          { name: 'Thread', value: thread.toString(), inline: true },
          { name: 'Creator', value: creator.toString(), inline: true },
          { name: 'Thread ID', value: thread.id, inline: true },
          { name: 'Created At', value: `<t:${Math.floor(thread.createdTimestamp! / 1000)}:F>`, inline: false }
        )
        .setTimestamp()
        .setFooter({ text: `Creator ID: ${creator.id}` });

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log forum thread creation:', error);
    }
  }

  async logForumThreadClosed(
    thread: ThreadChannel,
    closer: User | GuildMember,
    stats?: {
      messageCount: number;
      participantCount: number;
      duration: number;
    }
  ) {
    try {
      const settings = await db.getGuildSettings(thread.guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await thread.guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle('🔒 Forum Thread Closed')
        .setDescription(`Thread was closed in ${thread.parent?.toString()}`)
        .addFields(
          { name: 'Thread', value: `${thread.name} (${thread.id})`, inline: true },
          { name: 'Closed By', value: closer.toString(), inline: true },
          { name: 'Closed At', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
        )
        .setTimestamp()
        .setFooter({ text: `Closer ID: ${closer.id}` });

      if (stats) {
        const durationHours = Math.floor(stats.duration / 3600000);
        const durationMins = Math.floor((stats.duration % 3600000) / 60000);

        embed.addFields(
          { name: '📊 Thread Statistics', value: '\u200b', inline: false },
          { name: 'Messages', value: stats.messageCount.toString(), inline: true },
          { name: 'Participants', value: stats.participantCount.toString(), inline: true },
          { name: 'Duration', value: `${durationHours}h ${durationMins}m`, inline: true }
        );
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log forum thread closure:', error);
    }
  }

  async logForumThreadArchived(
    thread: ThreadChannel,
    stats?: {
      messageCount: number;
      participantCount: number;
      duration: number;
    }
  ) {
    try {
      const settings = await db.getGuildSettings(thread.guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await thread.guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(0xffa500)
        .setTitle('📦 Forum Thread Archived')
        .setDescription(`Thread was archived in ${thread.parent?.toString()}`)
        .addFields(
          { name: 'Thread', value: `${thread.name} (${thread.id})`, inline: true },
          { name: 'Archived At', value: `<t:${Math.floor(Date.now() / 1000)}:F>`, inline: true }
        )
        .setTimestamp();

      if (stats) {
        const durationHours = Math.floor(stats.duration / 3600000);
        const durationMins = Math.floor((stats.duration % 3600000) / 60000);

        embed.addFields(
          { name: '📊 Thread Statistics', value: '\u200b', inline: false },
          { name: 'Messages', value: stats.messageCount.toString(), inline: true },
          { name: 'Participants', value: stats.participantCount.toString(), inline: true },
          { name: 'Duration', value: `${durationHours}h ${durationMins}m`, inline: true }
        );
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log forum thread archival:', error);
    }
  }

  async logModerationAction(
    guild: Guild,
    action: string,
    target: User | GuildMember,
    moderator: User | GuildMember,
    reason?: string,
    duration?: string
  ) {
    try {
      const settings = await db.getGuildSettings(guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const colors: Record<string, number> = {
        warn: 0xffff00,
        mute: 0xff9900,
        kick: 0xff6600,
        ban: 0xff0000,
        softban: 0xff3300,
        unmute: 0x00ff00,
        unban: 0x00ff00,
      };

      const embed = new EmbedBuilder()
        .setColor(colors[action.toLowerCase()] || 0x0099ff)
        .setTitle(`🔨 Moderation Action: ${action.toUpperCase()}`)
        .addFields(
          { name: 'Target', value: target.toString(), inline: true },
          { name: 'Moderator', value: moderator.toString(), inline: true },
          { name: 'Target ID', value: target.id, inline: true }
        )
        .setTimestamp()
        .setFooter({ text: `Moderator ID: ${moderator.id}` });

      if (reason) {
        embed.addFields({ name: 'Reason', value: reason, inline: false });
      }

      if (duration) {
        embed.addFields({ name: 'Duration', value: duration, inline: true });
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log moderation action:', error);
    }
  }

  async logAutoModAction(guild: Guild, user: User, action: string, reason: string, messageContent?: string) {
    try {
      const settings = await db.getGuildSettings(guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(0xff6600)
        .setTitle('🤖 Auto-Moderation Action')
        .addFields(
          { name: 'User', value: user.toString(), inline: true },
          { name: 'Action', value: action, inline: true },
          { name: 'Reason', value: reason, inline: false }
        )
        .setTimestamp()
        .setFooter({ text: `User ID: ${user.id}` });

      if (messageContent && messageContent.length > 0) {
        const truncated = messageContent.length > 200 ? messageContent.substring(0, 200) + '...' : messageContent;
        embed.addFields({ name: 'Message Content', value: `\`\`\`${truncated}\`\`\``, inline: false });
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log auto-mod action:', error);
    }
  }

  async logUserReport(guild: Guild, reporter: User, reportedUser: User, reason: string, messageLink?: string) {
    try {
      const settings = await db.getGuildSettings(guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = (await guild.channels.fetch(settings.logChannelId)) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setColor(0xff0066)
        .setTitle('🚨 User Report Submitted')
        .addFields(
          { name: 'Reporter', value: reporter.toString(), inline: true },
          { name: 'Reported User', value: reportedUser.toString(), inline: true },
          { name: 'Reason', value: reason, inline: false }
        )
        .setTimestamp()
        .setFooter({ text: `Reporter ID: ${reporter.id} | Reported ID: ${reportedUser.id}` });

      if (messageLink) {
        embed.addFields({ name: 'Message', value: `[Jump to Message](${messageLink})`, inline: false });
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log user report:', error);
    }
  }
}

export const loggingService = new LoggingService();
