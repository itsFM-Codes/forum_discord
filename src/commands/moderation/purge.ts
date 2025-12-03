import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  TextChannel,
  Collection,
  Message,
  GuildMember,
} from 'discord.js';
import { hasModeratorRole } from '../../lib/permissions.js';

export default {
  data: new SlashCommandBuilder()
    .setName('purge')
    .setDescription('Bulk delete messages')
    .addIntegerOption(option =>
      option
        .setName('amount')
        .setDescription('Number of messages to delete (1-100)')
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption(option =>
      option.setName('user').setDescription('Only delete messages from this user').setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction: ChatInputCommandInteraction) {
    if (!interaction.guild || !interaction.member) {
      return interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
    }

    // Check permissions
    const isModerator = await hasModeratorRole(interaction.member as GuildMember);
    if (!isModerator) {
      return interaction.reply({ content: '❌ You do not have permission to use this command.', ephemeral: true });
    }

    const amount = interaction.options.getInteger('amount', true);
    const targetUser = interaction.options.getUser('user');
    const channel = interaction.channel as TextChannel;

    if (!channel || channel.isDMBased()) {
      return interaction.reply({ content: '❌ This command can only be used in text channels.', ephemeral: true });
    }

    try {
      await interaction.deferReply({ ephemeral: true });

      // Fetch messages
      const messages = await channel.messages.fetch({ limit: 100 });

      let toDelete: Collection<string, Message>;

      if (targetUser) {
        // Filter by user and limit
        const filtered = messages.filter((msg: Message) => msg.author.id === targetUser.id);
        toDelete = new Collection(Array.from(filtered.entries()).slice(0, amount));
      } else {
        toDelete = new Collection(Array.from(messages.entries()).slice(0, amount));
      }

      // Filter out messages older than 14 days (Discord limitation)
      const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const filteredMessages = toDelete.filter((msg: Message) => msg.createdTimestamp > twoWeeksAgo);

      if (filteredMessages.size === 0) {
        return interaction.editReply('❌ No messages found to delete (or all messages are older than 14 days).');
      }

      // Bulk delete
      const deleted = await channel.bulkDelete(filteredMessages, true);

      const embed = new EmbedBuilder()
        .setColor(0x00ff00)
        .setTitle('✅ Messages Purged')
        .setDescription(`Successfully deleted ${deleted.size} message(s)`)
        .setTimestamp();

      if (targetUser) {
        embed.addFields({ name: 'User Filter', value: targetUser.tag });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error('Error purging messages:', error);
      return interaction.editReply('❌ Failed to purge messages.');
    }
  },
};
