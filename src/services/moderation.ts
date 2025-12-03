import { Guild, EmbedBuilder, TextChannel } from 'discord.js';
import { db } from './database.js';
import { logger } from '../lib/logger.js';

export interface ModerationAction {
  type: string;
  guildId: string;
  userId: string;
  userName: string;
  moderatorId: string;
  moderatorName: string;
  reason?: string;
  duration?: number;
  expiresAt?: Date;
}

class ModerationService {
  async logAction(guild: Guild, action: ModerationAction): Promise<void> {
    try {
      const settings = await db.getGuildSettings(guild.id);
      if (!settings?.logChannelId) return;

      const logChannel = guild.channels.cache.get(settings.logChannelId) as TextChannel;
      if (!logChannel) return;

      const embed = new EmbedBuilder()
        .setTitle(`🔨 ${action.type.toUpperCase()}`)
        .setColor(this.getColorForAction(action.type))
        .addFields(
          { name: 'User', value: `<@${action.userId}> (${action.userName})`, inline: true },
          { name: 'Moderator', value: `<@${action.moderatorId}> (${action.moderatorName})`, inline: true }
        )
        .setTimestamp();

      if (action.reason) {
        embed.addFields({ name: 'Reason', value: action.reason });
      }

      if (action.duration) {
        embed.addFields({ name: 'Duration', value: this.formatDuration(action.duration) });
      }

      await logChannel.send({ embeds: [embed] });
    } catch (error) {
      logger.error('Failed to log moderation action:', error);
    }
  }

  private getColorForAction(type: string): number {
    const colors: Record<string, number> = {
      warn: 0xffa500, // Orange
      mute: 0xff0000, // Red
      unmute: 0x00ff00, // Green
      kick: 0xff6347, // Tomato
      ban: 0x8b0000, // Dark red
      unban: 0x90ee90, // Light green
      softban: 0xff4500, // Orange red
    };
    return colors[type.toLowerCase()] || 0x808080; // Default gray
  }

  private formatDuration(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);

    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);

    return parts.join(' ') || '< 1m';
  }

  parseDuration(duration: string): number | null {
    const regex = /(\d+)([smhdw])/g;
    let totalSeconds = 0;
    let match;

    while ((match = regex.exec(duration.toLowerCase())) !== null) {
      const value = parseInt(match[1]);
      const unit = match[2];

      switch (unit) {
        case 's':
          totalSeconds += value;
          break;
        case 'm':
          totalSeconds += value * 60;
          break;
        case 'h':
          totalSeconds += value * 3600;
          break;
        case 'd':
          totalSeconds += value * 86400;
          break;
        case 'w':
          totalSeconds += value * 604800;
          break;
      }
    }

    return totalSeconds > 0 ? totalSeconds : null;
  }
}

export const moderationService = new ModerationService();
