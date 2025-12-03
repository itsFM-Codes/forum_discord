import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ChannelType,
  ThreadChannel,
  GuildMember,
} from 'discord.js';
import { hasModeratorRole } from '../../lib/permissions.js';

export default {
  data: new SlashCommandBuilder()
    .setName('unlockthread')
    .setDescription('Unlock a forum thread or thread')
    .addChannelOption(option =>
      option
        .setName('thread')
        .setDescription('The thread to unlock (defaults to current channel)')
        .addChannelTypes(ChannelType.PublicThread, ChannelType.PrivateThread)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageThreads),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild || !interaction.member) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    // Check permissions
    const isModerator = await hasModeratorRole(interaction.member as GuildMember);
    if (!isModerator) {
      return interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
    }

    const threadOption = interaction.options.getChannel('thread') as ThreadChannel | null;
    const thread = threadOption || (interaction.channel?.isThread() ? (interaction.channel as ThreadChannel) : null);

    if (!thread || !thread.isThread()) {
      return interaction.reply({
        content: '❌ Please specify a thread or use this command in a thread.',
        ephemeral: true,
      });
    }

    try {
      await thread.setLocked(false);

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('🔓 Thread Unlocked')
        .setDescription(`${thread.toString()} has been unlocked`)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Post message in thread
      await thread.send(`🔓 This thread has been unlocked by ${interaction.user.toString()}`);
    } catch (error) {
      console.error('Error unlocking thread:', error);
      return interaction.reply({ content: '❌ Failed to unlock thread.', ephemeral: true });
    }
  },
};
