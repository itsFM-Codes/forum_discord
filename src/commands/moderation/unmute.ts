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
    .setName('unmute')
    .setDescription('Unmute a user')
    .addUserOption(option => option.setName('user').setDescription('The user to unmute').setRequired(true))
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

    if (!target) {
      return interaction.reply({ content: '❌ User not found in this server.', ephemeral: true });
    }

    try {
      // Remove timeout
      await target.timeout(null, `Unmuted by ${interaction.user.tag}`);

      // Deactivate mute infractions
      const infractions = await db.getInfractions(interaction.guild.id, target.id, true);
      const muteInfractions = infractions.filter((inf: { type: string }) => inf.type === 'mute');
      for (const inf of muteInfractions) {
        await db.deactivateInfraction(inf.id);
      }

      // Log the action
      await moderationService.logAction(interaction.guild, {
        type: 'unmute',
        guildId: interaction.guild.id,
        userId: target.id,
        userName: target.user.tag,
        moderatorId: interaction.user.id,
        moderatorName: interaction.user.tag,
      });

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ User Unmuted')
        .setDescription(`${target.toString()} has been unmuted`)
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error unmuting user:', error);
      return interaction.reply({ content: '❌ Failed to unmute user.', ephemeral: true });
    }
  },
};
