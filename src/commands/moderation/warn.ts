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
    .setName('warn')
    .setDescription('Issue a warning to a user')
    .addUserOption(option => option.setName('user').setDescription('The user to warn').setRequired(true))
    .addStringOption(option => option.setName('reason').setDescription('Reason for the warning').setRequired(false))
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

    const target = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || 'No reason provided';

    // Create infraction
    try {
      const infraction = await db.createInfraction({
        guildId: interaction.guild.id,
        userId: target.id,
        moderatorId: interaction.user.id,
        type: 'warn',
        reason,
      });

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'warn',
        guildId: interaction.guild.id,
        userId: target.id,
        userName: target.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
        reason,
      });

      // Send DM to user
      try {
        await target.send(`You have been warned in **${interaction.guild.name}**\n**Reason:** ${reason}`);
      } catch {
        // User has DMs disabled
      }

      const embed = new EmbedBuilder()
        .setColor(0xffa500)
        .setTitle('✅ Warning Issued')
        .setDescription(`${target.toString()} has been warned`)
        .addFields({ name: 'Reason', value: reason }, { name: 'Infraction ID', value: infraction.id })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error issuing warning:', error);
      return interaction.reply({ content: '❌ Failed to issue warning.', ephemeral: true });
    }
  },
};
