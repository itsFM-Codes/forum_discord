import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
  TextChannel,
  ThreadChannel,
  GuildMember,
} from 'discord.js';
import { hasModeratorRole } from '../../lib/permissions.js';

export default {
  data: new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Set slowmode for a channel or thread')
    .addIntegerOption(option =>
      option
        .setName('seconds')
        .setDescription('Slowmode duration in seconds (0 to disable)')
        .setMinValue(0)
        .setMaxValue(21600)
        .setRequired(true)
    )
    .addChannelOption(option =>
      option
        .setName('channel')
        .setDescription('The channel to set slowmode for (defaults to current)')
        .addChannelTypes(ChannelType.GuildText, ChannelType.PublicThread, ChannelType.PrivateThread)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild || !interaction.member) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    // Check permissions
    const isModerator = await hasModeratorRole(interaction.member as GuildMember);
    if (!isModerator) {
      return interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
    }

    const seconds = interaction.options.getInteger('seconds', true);
    const channelOption = interaction.options.getChannel('channel');
    const channel = (channelOption || interaction.channel) as TextChannel | ThreadChannel;

    if (!channel) {
      return interaction.reply({ content: '❌ Could not find channel.', ephemeral: true });
    }

    try {
      await channel.setRateLimitPerUser(seconds);

      const embed = new EmbedBuilder()
        .setColor(seconds > 0 ? 0xffa500 : 0x00ff00)
        .setTitle(seconds > 0 ? '⏱️ Slowmode Enabled' : '✅ Slowmode Disabled')
        .setDescription(`Slowmode for ${channel.toString()} has been ${seconds > 0 ? 'set to' : 'disabled'}`)
        .setTimestamp();

      if (seconds > 0) {
        embed.addFields({ name: 'Duration', value: this.formatDuration(seconds) });
      }

      return interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error('Error setting slowmode:', error);
      return interaction.reply({ content: '❌ Failed to set slowmode.', ephemeral: true });
    }
  },

  formatDuration(seconds: number): string {
    if (seconds < 60) return `${seconds} seconds`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes`;
    return `${Math.floor(seconds / 3600)} hours`;
  },
};
