import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  GuildMember,
} from 'discord.js';
import { db } from '../../services/database.js';
import { hasModeratorRole } from '../../lib/permissions.js';

export default {
  data: new SlashCommandBuilder()
    .setName('clearinfractions')
    .setDescription('Clear all infractions for a user')
    .addUserOption(option =>
      option.setName('user').setDescription('The user to clear infractions for').setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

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

    try {
      const result = await db.clearInfractions(interaction.guild.id, targetUser.id);

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Infractions Cleared')
        .setDescription(`All infractions for ${targetUser.toString()} have been cleared`)
        .addFields({ name: 'Total Cleared', value: result.count.toString() })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error clearing infractions:', error);
      return interaction.reply({ content: '❌ Failed to clear infractions.', ephemeral: true });
    }
  },
};
