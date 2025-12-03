import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
} from 'discord.js';
import { db } from '../../services/database.js';

export default {
  data: new SlashCommandBuilder()
    .setName('setlogchannel')
    .setDescription('Set the channel for moderation logs')
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('The channel to use for logs')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    const channel = interaction.options.getChannel('channel', true);

    try {
      await db.updateGuildSettings(interaction.guild.id, {
        logChannelId: channel.id,
      });

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Log Channel Set')
        .setDescription(`Moderation logs will now be sent to ${channel.toString()}`)
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error setting log channel:', error);
      return interaction.reply({ content: '❌ Failed to set log channel.', ephemeral: true });
    }
  },
};
