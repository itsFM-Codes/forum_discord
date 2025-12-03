import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  GuildMember,
} from 'discord.js';
import { db } from '../../services/database.js';
import { hasModeratorRole } from '../../lib/permissions.js';
import { moderationService } from '../../services/moderation.js';

export default {
  data: new SlashCommandBuilder()
    .setName('softban')
    .setDescription('Ban and immediately unban a user to delete their messages')
    .addUserOption(option => option.setName('user').setDescription('The user to softban').setRequired(true))
    .addStringOption(option => option.setName('reason').setDescription('Reason for the softban').setRequired(false))
    .addIntegerOption(option =>
      option
        .setName('delete_messages')
        .setDescription('Delete messages from the last X days (1-7)')
        .setMinValue(1)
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
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const deleteMessageDays = interaction.options.getInteger('delete_messages') || 7;

    try {
      // Create infraction
      await db.createInfraction({
        guildId: interaction.guild.id,
        userId: targetUser.id,
        moderatorId: interaction.user.id,
        type: 'softban',
        reason,
      });

      // Ban the user
      await interaction.guild.members.ban(targetUser.id, {
        reason: `Softban: ${reason}`,
        deleteMessageSeconds: deleteMessageDays * 24 * 60 * 60,
      });

      // Immediately unban
      await interaction.guild.members.unban(targetUser.id, 'Softban - automatic unban');

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'softban',
        guildId: interaction.guild.id,
        userId: targetUser.id,
        userName: targetUser.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
        reason,
      });

      const embed = new EmbedBuilder()
        .setColor(0xff4500)
        .setTitle('✅ User Softbanned')
        .setDescription(`${targetUser.tag} has been softbanned (messages deleted)`)
        .addFields({ name: 'Reason', value: reason })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error softbanning user:', error);
      return interaction.reply({ content: '❌ Failed to softban user.', ephemeral: true });
    }
  },
};
