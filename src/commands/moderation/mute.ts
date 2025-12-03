import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  GuildMember,
} from 'discord.js';
import { db } from '../../services/database.js';
import { hasModeratorRole, canModerate } from '../../lib/permissions.js';
import { moderationService } from '../../services/moderation.js';

export default {
  data: new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Mute a user')
    .addUserOption(option => option.setName('user').setDescription('The user to mute').setRequired(true))
    .addStringOption(option =>
      option.setName('duration').setDescription('Duration (e.g., 10m, 1h, 1d)').setRequired(false)
    )
    .addStringOption(option => option.setName('reason').setDescription('Reason for the mute').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild || !interaction.member) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    // Check permissions
    const isModerator = await hasModeratorRole(interaction.member as GuildMember);
    if (!isModerator) {
      return interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
    }

    const target = interaction.options.getMember('user') as GuildMember;
    const durationStr = interaction.options.getString('duration');
    const reason = interaction.options.getString('reason') || 'No reason provided';

    if (!target) {
      return interaction.reply({ content: '❌ User not found in this server.', ephemeral: true });
    }

    // Check if can moderate target
    if (!canModerate(interaction.member as GuildMember, target)) {
      return interaction.reply({ content: '❌ You cannot moderate this user.', ephemeral: true });
    }

    try {
      let durationSeconds: number | null = null;
      let expiresAt: Date | undefined;

      if (durationStr) {
        durationSeconds = moderationService.parseDuration(durationStr);
        if (!durationSeconds) {
          return interaction.reply({
            content: '❌ Invalid duration format. Use format like: 10m, 1h, 1d',
            ephemeral: true,
          });
        }
        expiresAt = new Date(Date.now() + durationSeconds * 1000);
      }

      // Apply timeout (Discord's built-in mute)
      const timeoutMs = durationSeconds
        ? Math.min(durationSeconds * 1000, 28 * 24 * 60 * 60 * 1000)
        : 28 * 24 * 60 * 60 * 1000; // Max 28 days
      await target.timeout(timeoutMs, reason);

      // Create infraction
      const infraction = await db.createInfraction({
        guildId: interaction.guild.id,
        userId: target.id,
        moderatorId: interaction.user.id,
        type: 'mute',
        reason,
        expiresAt,
      });

      // Schedule unmute if duration specified
      if (expiresAt) {
        await db.scheduleJob({
          guildId: interaction.guild.id,
          jobType: 'unmute',
          targetId: target.id,
          payload: JSON.stringify({ infractionId: infraction.id }),
          runAt: expiresAt,
        });
      }

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'mute',
        guildId: interaction.guild.id,
        userId: target.id,
        userName: target.user.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
        reason,
        duration: durationSeconds || undefined,
      });

      // Send DM to user
      try {
        const dmMessage = `You have been muted in **${interaction.guild.name}**${durationStr ? ` for ${durationStr}` : ''}\n**Reason:** ${reason}`;
        await target.send(dmMessage);
      } catch {
        // User has DMs disabled
      }

      const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle('✅ User Muted')
        .setDescription(`${target.toString()} has been muted`)
        .addFields({ name: 'Reason', value: reason }, { name: 'Duration', value: durationStr || 'Permanent' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error muting user:', error);
      return interaction.reply({ content: '❌ Failed to mute user.', ephemeral: true });
    }
  },
};
