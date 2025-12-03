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
    .setName('kick')
    .setDescription('Kick a user from the server')
    .addUserOption(option => option.setName('user').setDescription('The user to kick').setRequired(true))
    .addStringOption(option => option.setName('reason').setDescription('Reason for the kick').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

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
    const reason = interaction.options.getString('reason') || 'No reason provided';

    if (!target) {
      return interaction.reply({ content: '❌ User not found in this server.', ephemeral: true });
    }

    // Check if can moderate target
    if (!canModerate(interaction.member as GuildMember, target)) {
      return interaction.reply({ content: '❌ You cannot moderate this user.', ephemeral: true });
    }

    try {
      // Create infraction
      await db.createInfraction({
        guildId: interaction.guild.id,
        userId: target.id,
        moderatorId: interaction.user.id,
        type: 'kick',
        reason,
      });

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'kick',
        guildId: interaction.guild.id,
        userId: target.id,
        userName: target.user.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
        reason,
      });

      // Send DM to user before kicking
      try {
        await target.send(`You have been kicked from **${interaction.guild.name}**\n**Reason:** ${reason}`);
      } catch {
        // User has DMs disabled
      }

      // Kick the user
      await target.kick(reason);

      const embed = new EmbedBuilder()
        .setColor(0xff6347)
        .setTitle('✅ User Kicked')
        .setDescription(`${target.user.tag} has been kicked`)
        .addFields({ name: 'Reason', value: reason })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error kicking user:', error);
      return interaction.reply({ content: '❌ Failed to kick user.', ephemeral: true });
    }
  },
};
