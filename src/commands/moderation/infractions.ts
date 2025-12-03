import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder, GuildMember } from 'discord.js';
import { db } from '../../services/database.js';
import { hasModeratorRole } from '../../lib/permissions.js';

export default {
  data: new SlashCommandBuilder()
    .setName('infractions')
    .setDescription('View infractions for a user')
    .addUserOption(option => option.setName('user').setDescription('The user to check').setRequired(true))
    .addBooleanOption(option =>
      option.setName('active_only').setDescription('Show only active infractions').setRequired(false)
    ),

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
    const activeOnly = interaction.options.getBoolean('active_only') || false;

    try {
      const infractions = await db.getInfractions(interaction.guild.id, targetUser.id, activeOnly);

      if (infractions.length === 0) {
        return interaction.reply({
          content: `${targetUser.toString()} has no ${activeOnly ? 'active ' : ''}infractions.`,
          ephemeral: true,
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0xffa500)
        .setTitle(`📋 Infractions for ${targetUser.tag}`)
        .setDescription(`Total: ${infractions.length} ${activeOnly ? 'active ' : ''}infraction(s)`)
        .setThumbnail(targetUser.displayAvatarURL())
        .setTimestamp();

      // Show up to 10 most recent infractions
      const displayInfractions = infractions.slice(0, 10);

      for (const inf of displayInfractions) {
        const moderator = await interaction.client.users.fetch(inf.moderatorId).catch(() => null);
        const moderatorName = moderator ? moderator.tag : 'Unknown';

        const fieldValue = [
          `**Type:** ${inf.type}`,
          `**Moderator:** ${moderatorName}`,
          `**Reason:** ${inf.reason || 'No reason provided'}`,
          `**Date:** <t:${Math.floor(new Date(inf.createdAt).getTime() / 1000)}:R>`,
          `**Status:** ${inf.active ? '🔴 Active' : '✅ Inactive'}`,
          inf.expiresAt ? `**Expires:** <t:${Math.floor(new Date(inf.expiresAt).getTime() / 1000)}:R>` : null,
        ]
          .filter(Boolean)
          .join('\n');

        embed.addFields({
          name: `Infraction #${inf.id.slice(0, 8)}`,
          value: fieldValue,
          inline: false,
        });
      }

      if (infractions.length > 10) {
        embed.setFooter({ text: `Showing 10 of ${infractions.length} infractions` });
      }

      return interaction.reply({ embeds: [embed], ephemeral: true });
    } catch (error) {
      console.error('Error fetching infractions:', error);
      return interaction.reply({ content: '❌ Failed to fetch infractions.', ephemeral: true });
    }
  },
};
