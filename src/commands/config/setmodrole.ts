import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits, EmbedBuilder } from 'discord.js';
import { db } from '../../services/database.js';

export default {
  data: new SlashCommandBuilder()
    .setName('setmodrole')
    .setDescription('Set the moderator role')
    .addRoleOption(option =>
      option.setName('role').setDescription('The role that should have moderator permissions').setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    const role = interaction.options.getRole('role', true);

    try {
      await db.updateGuildSettings(interaction.guild.id, {
        modRoleId: role.id,
      });

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Moderator Role Set')
        .setDescription(`${role.toString()} is now the moderator role`)
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error setting mod role:', error);
      return interaction.reply({ content: '❌ Failed to set moderator role.', ephemeral: true });
    }
  },
};
