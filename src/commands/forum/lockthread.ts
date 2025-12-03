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
    .setName('lockthread')
    .setDescription('Lock a forum thread or thread')
    .addChannelOption(option =>
      option
        .setName('thread')
        .setDescription('The thread to lock (defaults to current channel)')
        .addChannelTypes(ChannelType.PublicThread, ChannelType.PrivateThread)
        .setRequired(false)
    )
    .addStringOption(option => option.setName('reason').setDescription('Reason for locking').setRequired(false))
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
    const reason = interaction.options.getString('reason') || 'No reason provided';

    if (!thread || !thread.isThread()) {
      return interaction.reply({
        content: '❌ Please specify a thread or use this command in a thread.',
        ephemeral: true,
      });
    }

    try {
      await thread.setLocked(true, reason);
      await thread.setArchived(false); // Unarchive so it stays visible

      const embed = new EmbedBuilder()
        .setColor(0xff0000)
        .setTitle('🔒 Thread Locked')
        .setDescription(`${thread.toString()} has been locked`)
        .addFields({ name: 'Reason', value: reason })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

      // Post message in thread
      await thread.send(`🔒 This thread has been locked by ${interaction.user.toString()}\n**Reason:** ${reason}`);
    } catch (error) {
      console.error('Error locking thread:', error);
      return interaction.reply({ content: '❌ Failed to lock thread.', ephemeral: true });
    }
  },
};
