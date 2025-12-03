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
    .setName('ban')
    .setDescription('Ban a user from the server')
    .addUserOption(option => option.setName('user').setDescription('The user to ban').setRequired(true))
    .addStringOption(option =>
      option.setName('duration').setDescription('Duration for temporary ban (e.g., 1d, 7d, 30d)').setRequired(false)
    )
    .addStringOption(option => option.setName('reason').setDescription('Reason for the ban').setRequired(false))
    .addIntegerOption(option =>
      option
        .setName('delete_messages')
        .setDescription('Delete messages from the last X days (0-7)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild || !interaction.member) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    // Check permissions
    const isModerator = await hasModeratorRole(interaction.member as GuildMember);
    if (!isModerator) {
      return interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
    }

    const targetUser = interaction.options.getUser('user', true);
    const durationStr = interaction.options.getString('duration');
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const deleteMessageDays = interaction.options.getInteger('delete_messages') || 0;

    // Check if user is in the server
    const target = interaction.guild.members.cache.get(targetUser.id);
    if (target) {
      // Check if can moderate target
      if (!canModerate(interaction.member as GuildMember, target)) {
        return interaction.reply({ content: '❌ You cannot moderate this user.', ephemeral: true });
      }
    }

    try {
      let durationSeconds: number | null = null;
      let expiresAt: Date | undefined;

      if (durationStr) {
        durationSeconds = moderationService.parseDuration(durationStr);
        if (!durationSeconds) {
          return interaction.reply({
            content: '❌ Invalid duration format. Use format like: 1d, 7d, 30d',
            ephemeral: true,
          });
        }
        expiresAt = new Date(Date.now() + durationSeconds * 1000);
      }

      // Create infraction
      const infraction = await db.createInfraction({
        guildId: interaction.guild.id,
        userId: targetUser.id,
        moderatorId: interaction.user.id,
        type: 'ban',
        reason,
        expiresAt,
      });

      // Send DM to user before banning
      try {
        const dmMessage = `You have been banned from **${interaction.guild.name}**${durationStr ? ` for ${durationStr}` : ''}\n**Reason:** ${reason}`;
        await targetUser.send(dmMessage);
      } catch {
        // User has DMs disabled
      }

      // Ban the user
      await interaction.guild.members.ban(targetUser.id, {
        reason,
        deleteMessageSeconds: deleteMessageDays * 24 * 60 * 60,
      });

      // Schedule unban if duration specified
      if (expiresAt) {
        await db.scheduleJob({
          guildId: interaction.guild.id,
          jobType: 'unban',
          targetId: targetUser.id,
          payload: JSON.stringify({ infractionId: infraction.id }),
          runAt: expiresAt,
        });
      }

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'ban',
        guildId: interaction.guild.id,
        userId: targetUser.id,
        userName: targetUser.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
        reason,
        duration: durationSeconds || undefined,
      });

      const embed = new EmbedBuilder()
        .setColor(0x8b0000)
        .setTitle('✅ User Banned')
        .setDescription(`${targetUser.tag} has been banned`)
        .addFields({ name: 'Reason', value: reason }, { name: 'Duration', value: durationStr || 'Permanent' })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error banning user:', error);
      return interaction.reply({ content: '❌ Failed to ban user.', ephemeral: true });
    }
  },
};
